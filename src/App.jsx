import React, { useState } from 'react'
import RichEditor from './components/Editor'

export default function App() {
  const [content, setContent] = useState('<p>Hello from the WYSIWYG editor!</p>')

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: 20 }}>
      <h1>Rich text editor (TinyMCE)</h1>
      <RichEditor value={content} onChange={setContent} />

      <h2 style={{ marginTop: 24 }}>Preview (rendered HTML)</h2>
      <div
        style={{ border: '1px solid #ddd', padding: 12, minHeight: 120 }}
        dangerouslySetInnerHTML={{ __html: content }}
      />
    </div>
  )
}
