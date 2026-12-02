// the names of untranslated resources (untranslatable.js) per type, for a
// reader or a writer to leave out: a string and a plurals may share a name
export default function namesByType (resources) {
  const names = { string: [], 'string-array': [], plurals: [] }
  ;(resources || []).forEach((r) => {
    if (names[r.type]) names[r.type].push(r.name)
  })
  return names
}
