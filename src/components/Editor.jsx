import React, { useRef } from 'react'
import { Editor } from '@tinymce/tinymce-react'

export default function RichEditor({ value, onChange }) {
  const editorRef = useRef(null)

  return (
    <Editor
      onInit={(evt, editor) => (editorRef.current = editor)}
      initialValue={value}
      init={{
        height: 400,
        menubar: true,
        plugins: [
          'advlist autolink lists link image charmap preview anchor',
          'searchreplace visualblocks code fullscreen',
          'insertdatetime media table paste help wordcount'
        ],
        toolbar:
          'undo redo | formatselect | bold italic backcolor | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | removeformat | help'
      }}
      onEditorChange={(newValue) => onChange(newValue)}
    />
  )
}
