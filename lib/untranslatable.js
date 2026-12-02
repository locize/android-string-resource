const attribute = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const attributesOf = (text) => {
  const found = {}
  let m
  attribute.lastIndex = 0
  while ((m = attribute.exec(text))) found[m[1]] = m[2] !== undefined ? m[2] : m[3]
  return found
}

const attributes = '((?:\\s+[^\\s=/>]+\\s*=\\s*(?:"[^"]*"|\'[^\']*\'))*)\\s*'
const comment = '<!--[\\s\\S]*?-->'
// a comment (skipped, so a commented-out resource does not count) or a
// resource as written, from its opening tag to its closing one; a CDATA
// section or a comment inside it is taken whole, even if it holds </string>
const resource = new RegExp(`${comment}|<(string-array|string|plurals)${attributes}(?:/>|>(?:<!\\[CDATA\\[[\\s\\S]*?\\]\\]>|${comment}|[\\s\\S])*?</\\1\\s*>)`, 'g')
const resourcesTag = new RegExp(`<resources${attributes}/?>`)

/**
 * The resources Android leaves untranslated (`translatable="false"`) in a
 * strings.xml: each one's type, name and source text exactly as written, and
 * the `xmlns:` attributes of `<resources>` they may need (`tools:ignore`).
 * A tool keeps them out of translation (`asr2js` with `skipUntranslatable`)
 * and writes them back into the source file unchanged (`js2asr` with
 * `untranslatable`). It reads the text as it is and never throws, so a file
 * the parser reads (entities of a DOCTYPE, a stray `&`) reads here too.
 */
export default function untranslatable (str) {
  const result = { resources: [], attributes: {} }
  if (typeof str !== 'string' || str.indexOf('translatable') < 0) return result
  let m
  resource.lastIndex = 0
  while ((m = resource.exec(str))) {
    if (!m[1]) continue // a comment
    const attrs = attributesOf(m[2])
    if (!attrs.translatable || attrs.translatable.toLowerCase() !== 'false' || !attrs.name) continue
    result.resources.push({ type: m[1], name: attrs.name, source: m[0] })
  }
  if (result.resources.length === 0) return result
  const r = resourcesTag.exec(str.replace(new RegExp(comment, 'g'), ''))
  const resAttrs = r ? attributesOf(r[1]) : {}
  Object.keys(resAttrs).forEach((a) => {
    if (a.indexOf('xmlns:') === 0) result.attributes[a] = resAttrs[a]
  })
  return result
}
