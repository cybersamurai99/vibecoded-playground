const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDb } = require('./db');

const app = express();
const PORT = 3000;

// Middleware Setup
app.use(cors()); // Allows frontend served from different origin (or during dev)
app.use(express.json({ limit: '1mb' })); // For handling large JSON content like TipTap data

// Serve static files from the public directory (index.html, style.css, app.js)
app.use(express.static(path.join(__dirname, 'public')));


// --- Utility Functions ---

/**
 * Helper to safely convert BigInt IDs returned by better-sqlite3's lastInsertRowid
 * or other queries into standard Numbers for serialization/API consistency.
 * @param {Object} result - The object potentially containing a BigInt ID.
// ... (rest of the file)
const safeNumber = (result) => {
    if (typeof result === 'bigint') {
        return Number(result);
    }
    return result;
};

/**
 * Retrieves and populates all notes along with their associated tags.
 * @param {string} search - Search term for full-text search.
 * @param {number} [tagId] - Optional filter by tag ID.
 * @returns {Promise<Array>} A promise resolving to an array of note objects.
 */
async function getNotes(search, tagId) {
    const db = getDb();

    // 1. Get all notes (filtering title or content via LIKE)
    let sql = `SELECT id, title, content, created_at, updated_at FROM notes WHERE title LIKE ? OR content LIKE ?`;
    const params = [
        `%${search}%`,
        `%${search}%`
    ];

    if (tagId) {
        sql += " AND EXISTS (SELECT 1 FROM note_tags nt WHERE nt.note_id = notes.id AND nt.tag_id = ?)";
        params.push(tagId);
    }

    // Execute the query using standard array parameters for better-sqlite3
    let notesData = [];
    try {
        const stmt = db.prepare(sql);
        notesData = stmt.all(params);
    } catch (e) {
        console.error("Error querying notes:", e);
        return [];
    }

    // 2. Get all tags and their counts for the sidebar/filtering
    const tagStmt = db.prepare(`
      SELECT t.id, t.name, COUNT(nt.tag_id) AS count
      FROM tags t LEFT JOIN note_tags nt ON t.id = nt.tag_id
      GROUP BY t.id
      ORDER BY t.name ASC;
    `);
    const tagsData = tagStmt.all();


    // 3. Combine notes and associated tags (this is the most complex part)
    const allNotesWithTags = [];

    for (const note of notesData) {
        const noteId = safeNumber(note.id);
        
        // Get all associated tag IDs for this note
        const tagsStmt = db.prepare(`SELECT t.id, t.name FROM tags t JOIN note_tags nt ON t.id = nt.tag_id WHERE nt.note_id = ?`);
        const tags = tagsStmt.all(noteId);

        // Structure the output
        allNotesWithTags.push({
            ...note,
            tags: tags.map(t => ({ id: safeNumber(t.id), name: t.name })),
            tagIds: tags.map(t => safeNumber(t.id)), // For easy filtering later
            // Simulate plain text extraction (must be done on client side or sophisticatedly here)
        });
    }

    return { notes: allNotesWithTags, tags: tagsData };
}


/**
 * API Endpoint: GET /api/notes
 * List notes, optionally filtered by search term and tag.
 */
app.get('/api/notes', async (req, res) => {
    const { search, tag } = req.query;

    let searchParam = search ? `%${search}%` : null;
    let tagId = tag ? parseInt(tag) : null;

    try {
        const result = await getNotes(searchParam || '', tagId);
        res.json({ notes: result.notes, tags: result.tags });
    } catch (error) {
        console.error("Error retrieving notes:", error);
        res.status(500).send('Internal server error');
    }
});

/**
 * API Endpoint: GET /api/notes/:id
 * Get single note and its tags.
 */
app.get('/api/notes/:id', async (req, res) => {
    const noteId = parseInt(req.params.id);
    const db = getDb();

    try {
        // 1. Fetch Note Details
        const noteStmt = db.prepare(`SELECT id, title, content, created_at, updated_at FROM notes WHERE id = ?`);
        const noteData = noteStmt.get(noteId);

        if (!noteData) {
            return res.status(404).send('Note not found');
        }

        // 2. Fetch Associated Tags
        const tagQuerySql = `
            SELECT t.id, t.name
            FROM tags t JOIN note_tags nt ON t.id = nt.tag_id
            WHERE nt.note_id = ?;
        `;
        const tagStmt = db.prepare(tagQuerySql);
        const tagsData = tagStmt.all(noteId);

        // 3. Fetch All Tags (for UI completeness, if needed) and count for cleanup logic later
        const allTagsStmt = db.prepare(`SELECT id, name FROM tags`);
        const allTags = allTagsStmt.all();


        res.json({ 
            note: { 
                id: safeNumber(noteData.id), 
                title: noteData.title, 
                content: noteData.content, // Raw JSON content
                created_at: noteData.created_at,
                updated_at: noteData.updated_at
            },
            tags: tagsData.map(t => ({ id: safeNumber(t.id), name: t.name })),
            allTags: allTags.map(t => ({ id: safeNumber(t.id), name: t.name }))
        });

    } catch (error) {
        console.error("Error retrieving single note:", error);
        res.status(500).send('Internal server error');
    }
});


/**
 * API Endpoint: POST /api/notes
 * Create a new note.
 */
app.post('/api/notes', async (req, res) => {
    const db = getDb();
    const { title, content } = req.body;

    if (!title || !content) {
        return res.status(400).send('Title and content are required.');
    }

    try {
        // 1. Insert the note content
        const insertStmt = db.prepare(`INSERT INTO notes (title, content) VALUES (?, ?)`);
        const result = insertStmt.run(title, JSON.stringify(content)); // Store TipTap JSON stringified

        const newNoteId = safeNumber(result.lastInsertRowid);

        // 2. Return the created note structure
        res.status(201).json({
            id: newNoteId,
            title: title,
            content: JSON.parse(content), // Re-parse for client usage
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        });

    } catch (error) {
        console.error("Error creating note:", error);
        res.status(500).send('Failed to create note');
    }
});


/**
 * API Endpoint: PUT /api/notes/:id
 * Update an existing note.
 */
app.put('/api/notes/:id', async (req, res) => {
    const noteId = parseInt(req.params.id);
    const db = getDb();
    const { title, content } = req.body;

    if (!title && !content) {
        return res.status(400).send('No changes provided.');
    }

    try {
        // 1. Update the note fields (only if changed)
        let updateSql = 'UPDATE notes SET updated_at = CURRENT_TIMESTAMP';
        let params = [];
        let updatesMade = false;

        if (title && title !== 'null') {
            updateSql += ', title = ?';
            params.push(title);
            updatesMade = true;
        }
        if (content && content !== 'null') {
             // Ensure we pass the JSON stringified version for storage
            const jsonContent = JSON.stringify(content);
            updateSql += ', content = ?'; 
            params.push(jsonContent);
            updatesMade = true;
        }

        if (updatesMade) {
            updateSql = 'UPDATE notes SET ' + updateSql + ' WHERE id = ?';
            params.push(noteId);
            db.prepare(updateSql).run(params);
        } else {
             // If no fields are updated, still ensure the timestamp is touched for consistency
             db.prepare('UPDATE notes SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(noteId);
        }

        res.json({ message: `Note ${noteId} updated successfully.` });

    } catch (error) {
        console.error("Error updating note:", error);
        res.status(500).send('Failed to update note');
    }
});

/**
 * API Endpoint: DELETE /api/notes/:id
 * Delete a note.
 */
app.delete('/api/notes/:id', async (req, res) => {
    const noteId = parseInt(req.params.id);
    const db = getDb();

    try {
        // Deletion is safe due to CASCADE foreign keys in the schema definition.
        const deleteStmt = db.prepare(`DELETE FROM notes WHERE id = ?`);
        const result = deleteStmt.run(noteId);

        if (result.changes === 0) {
            return res.status(404).send('Note not found');
        }

        res.json({ message: `Note ${noteId} deleted successfully.` });
    } catch (error) {
        console.error("Error deleting note:", error);
        res.status(500).send('Failed to delete note');
    }
});


/**
 * API Endpoint: GET /api/tags
 * List all tags with associated note counts.
 */
app.get('/api/tags', async (req, res) => {
    const db = getDb();

    try {
        // Query structure already implemented in getNotes utility to fetch tag counts efficiently
        const stmt = db.prepare(`
            SELECT t.id, t.name, COUNT(nt.tag_id) AS count
            FROM tags t LEFT JOIN note_tags nt ON t.id = nt.tag_id
            GROUP BY t.id, t.name
            ORDER BY t.name ASC;
        `);
        const result = stmt.all();

        // Format the output to match { id: number, name: string, count: number }
        const formattedTags = result.map(row => ({
             id: parseInt(safeNumber(row.id)), 
             name: row.name, 
             count: parseInt(safeNumber(row.count))
        }));

        res.json({ tags: formattedTags });

    } catch (error) {
        console.error("Error listing tags:", error);
        res.status(500).send('Failed to list tags');
    }
});


/**
 * API Endpoint: POST /api/notes/:id/tags
 * Add a tag to an existing note.
 */
app.post('/api/notes/:id/tags', async (req, res) => {
    const noteId = parseInt(req.params.id);
    const { tagId } = req.body;

    if (!tagId) {
        return res.status(400).send('Tag ID is required.');
    }

    const db = getDb();
    const tagIdNum = parseInt(tagId);

    try {
        // Check if the note and tag exist first (optional but good practice)
        await db.prepare("SELECT 1 FROM notes WHERE id = ?").run(noteId); // Check note
        await db.prepare("SELECT 1 FROM tags WHERE id = ?").run(tagIdNum); // Check tag

        // Use INSERT OR IGNORE to prevent primary key violation if relationship already exists
        const stmt = db.prepare(`INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?) ON CONFLICT DO NOTHING`);
        stmt.run(noteId, tagIdNum);

        // Cleanup: Check for orphaned tags and delete them if count is 0
        await cleanOrphanedTags();

        res.json({ message: 'Tag added successfully.' });

    } catch (error) {
        console.error("Error adding tag:", error);
        res.status(500).send('Failed to add tag');
    }
});


/**
 * API Endpoint: DELETE /api/notes/:id/tags/:tagId
 * Remove a tag association from a note and clean up orphaned tags.
 */
app.delete('/api/notes/:id/tags/:tagId', async (req, res) => {
    const noteId = parseInt(req.params.id);
    const tagIdToDelete = parseInt(req.params.tagId);
    const db = getDb();

    try {
        // 1. Remove the association
        const deleteStmt = db.prepare(`DELETE FROM note_tags WHERE note_id = ? AND tag_id = ?`);
        const result = deleteStmt.run(noteId, tagIdToDelete);

        if (result.changes === 0) {
            return res.status(404).send('Tag association not found.');
        }

        // 2. Cleanup: Check for orphaned tags and delete them if count is 0
        await cleanOrphanedTags();

        res.json({ message: 'Tag removed and cleanup completed.' });

    } catch (error) {
        console.error("Error removing tag:", error);
        res.status(500).send('Failed to remove tag');
    }
});


/**
 * API Endpoint: DELETE /api/tags/:id
 * Delete a tag entirely, if no notes use it.
 */
app.delete('/api/tags/:id', async (req, res) => {
    const tagId = parseInt(req.params.id);
    const db = getDb();

    try {
        // Check how many notes reference this tag
        const countStmt = db.prepare('SELECT COUNT(*) as count FROM note_tags WHERE tag_id = ?');
        const result = countStmt.get(tagId);
        
        if (result.count > 0) {
            return res.status(409).send('Cannot delete this tag; it is associated with one or more notes.');
        }

        // If no references, proceed to deletion
        const deleteTagStmt = db.prepare(`DELETE FROM tags WHERE id = ?`);
        const resultDelete = deleteTagStmt.run(tagId);

        res.json({ message: `Tag ${tagId} deleted successfully.` });

    } catch (error) {
        console.error("Error deleting tag:", error);
        res.status(500).send('Failed to delete tag');
    }
});


/**
 * INTERNAL CLEANUP FUNCTION: Deletes tags that are no longer associated with any notes.
 */
async function cleanOrphanedTags() {
    const db = getDb();

    // SQL to find and delete tags where no records exist in note_tags
    const cleanupStmt = db.prepare(`
        DELETE FROM tags 
        WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags);
    `);
    const result = cleanupStmt.run();
    console.log(`[CLEANUP] Cleaned up ${result.changes} orphaned tags.`);
}

// --- Initialization & Server Start ---
async function startServer() {
    const dbInstance = getDb(); // Ensures database is initialized
    app.listen(PORT, () => {
        console.log(`\n==============================================`);
        console.log(`✅ Note-Taking Backend API running on http://localhost:${PORT}`);
        console.log(`==============================================\n`);
    });
}

startServer();