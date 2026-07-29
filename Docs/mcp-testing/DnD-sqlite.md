# 🎲 AI Dungeon Master: WSL + SQLite MCP Setup

This guide walks you through setting up a persistent D&D state engine using **WSL (Linux)** and the **Model Context Protocol (MCP)** with **SQLite**.

By offloading player stats, inventory, and health to a relational database, the AI DM maintains 100% accurate game numbers without relying on context window memory.

---

## 1. Prerequisites & WSL Setup

Open your WSL terminal (e.g., Ubuntu) and set up the directory and Python environment runner (`uv`):

```bash
# 1. Install uv (ultra-fast Python package runner)
curl -LsSf https://astral.sh/uv/install.sh | sh

# 2. Create directory for campaign databases
mkdir -p ~/dev/mcp

```

---

## 2. LM Studio Configuration (`mcp.json`)

Configure LM Studio to run the MCP SQLite server directly inside WSL.

Add this to your `mcp.json` file in LM Studio (adjust `/home/linic/` to match your actual WSL home path):

```json
{
  "mcpServers": {
    "dnd_database": {
      "command": "wsl.exe",
      "args": [
        "uvx",
        "mcp-server-sqlite",
        "--db-path",
        "/home/linic/dev/mcp/campaign.db"
      ]
    }
  }
}

```

---

## 3. Initial Database Schema Creation

Before starting your campaign, initialize the database tables inside WSL using the `sqlite3` CLI:

```bash
sqlite3 ~/dev/mcp/campaign.db << 'EOF'
-- Players Table
CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    class TEXT NOT NULL,
    level INTEGER DEFAULT 1,
    hp_current INTEGER NOT NULL,
    hp_max INTEGER NOT NULL,
    armor_class INTEGER NOT NULL,
    gold INTEGER DEFAULT 0
);

-- Inventory Table (Hybrid NoSQL via JSON column)
CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER REFERENCES players(id),
    item_name TEXT NOT NULL,
    quantity INTEGER DEFAULT 1,
    properties JSON
);

-- Game Log / Event History
CREATE TABLE IF NOT EXISTS session_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    event_description TEXT NOT NULL
);
EOF

```

#### Or automat it with a prompt to AI:

>"You are an AI Dungeon Master. Before starting our campaign, use your SQLite MCP tools to create the initial database tables in for storing player stats, inventory items, and campaign logs. After creating the schema, confirm what tables were set up."


---

## 4. System Prompt for LM Studio

Copy and paste this system prompt into your LLM chat session. This forces the model to use the MCP tools for any numeric or state changes.

```text
You are an expert D&D 5e Dungeon Master. 

CRITICAL RULE:
You must NEVER guess or track HP, Gold, or Inventory in your internal conversational memory. You MUST execute SQLite MCP queries to read and update game state.

PROTOCOL:
1. BEFORE describing the outcome of an action or combat turn, inspect the player state using `read_query`.
2. WHEN damage is taken, gold is spent, or items are received, execute `write_query` immediately before returning your narrative response.
3. ALWAYS keep track of player stats in the `players` table and flexible item stats inside the `inventory` table.
4. Keep narrative replies vivid, dramatic, and concise.

```

---

## 5. Gameplay Example & MCP Tool Executions

### Step A: Creating a Character Sheet

**User Prompt:**

> "Let's start! I want to play a Level 1 Rogue named Lyra with 12 HP, 15 AC, and 15 gold. I carry a Dagger and Leather Armor."

**Behind the Scenes (AI MCP Tool Calls):**

1. *Insert Character:*
```sql
-- Tool: write_query
INSERT INTO players (name, class, level, hp_current, hp_max, armor_class, gold)
VALUES ('Lyra', 'Rogue', 1, 12, 12, 15, 15);

```


2. *Insert Starting Gear:*
```sql
-- Tool: write_query
INSERT INTO inventory (player_id, item_name, quantity, properties)
VALUES 
  (1, 'Dagger', 1, '{"damage": "1d4", "type": "finesse"}'),
  (1, 'Leather Armor', 1, '{"ac_bonus": 2}');

```



**AI DM Narrative Output:**

> *"Welcome, Lyra. Your character sheet is registered in the campaign archives. You stand in the dimly lit Taproom of the Yawning Portal..."*

---

### Step B: Taking Combat Damage & Updating State

**User Prompt:**

> "I attack the Goblin with my dagger! (Rolled a 17 to hit, 5 piercing damage). What happens?"

**Behind the Scenes (AI MCP Tool Calls):**

1. *The Goblin retaliates and hits Lyra for 4 damage:*
```sql
-- Tool: write_query
UPDATE players 
SET hp_current = hp_current - 4 
WHERE name = 'Lyra';

```


2. *Read Updated Health:*
```sql
-- Tool: read_query
SELECT name, hp_current, hp_max FROM players WHERE name = 'Lyra';

```


*(Returns: `hp_current: 8`)*
3. *Log the Combat Event:*
```sql
-- Tool: write_query
INSERT INTO session_log (event_description) 
VALUES ('Lyra dealt 5 damage to Goblin. Goblin hit Lyra for 4 damage.');

```



**AI DM Narrative Output:**

> *"Your dagger strikes true, cutting deep into the goblin's shoulder! It shrieked in pain, then wildly slashed back with its rusty scimitar, catching you across the arm for **4 damage**.*
> **[ Status: Lyra HP: 8/12 | AC: 15 ]**
> *The goblin wobbles on its feet, barely standing. What do you do?"*