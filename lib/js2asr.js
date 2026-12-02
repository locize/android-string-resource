import convert from 'xml-js'
import namesByType from './namesByType.js'

// https://developer.android.com/guide/topics/resources/string-resource.html#FormattingAndStyling
// a leading @ or ? would be read as a resource or style reference, a tab as foldable whitespace
const escape = (str) => str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/^([@?])/, '\\$1')

const singleTags = [
  'div',
  'br',
  'span'
]
const closingTags = [
  'b',
  'em',
  'i',
  'cite',
  'dfn',
  'big',
  'small',
  'font',
  'tt',
  's',
  'strike',
  'del',
  'u',
  'sup',
  'sub',
  'ul',
  'li',
  'p',
  'xliff:g',
  'a'
]
const regexString = closingTags.map((t) => `(</${t}>)`).concat(singleTags.map((t) => `(<${t})`)).join('|')
const tagsRegex = new RegExp(regexString, 'm')

const textOrCData = (text) => {
  if (text.indexOf('<![CDATA[') < 0 && tagsRegex.test(text)) {
    return {
      type: 'cdata',
      cdata: text
    }
  }
  return {
    type: 'text',
    text: escape(text)
  }
}

const getElements = (text) => {
  if (text.indexOf('<![CDATA[') < 0 && tagsRegex.test(text)) {
    const jsxml = convert.xml2js('<root>' + text + '</root>', { compress: false })
    jsxml.elements[0].elements.forEach((ele) => {
      if (ele.type === 'text') ele.text = escape(ele.text)
    })
    return jsxml.elements[0].elements
  }
  return [textOrCData(text)]
}

const js2asrClb = (resources, opt, cb) => {
  if (!cb && typeof opt === 'function') {
    cb = opt
    opt = { indent: '  ' }
  }
  opt = opt || { indent: '  ' }
  opt.comment = opt.comment || 'comment'
  const options = {
    spaces: opt.indent || '  ',
    compact: false
  }

  const declAttr = {
    version: '1.0',
    encoding: 'utf-8'
  }

  const resAttr = {}

  const comments = []

  const stringElements = []
  const arrayElements = []
  const pluralElements = []

  // translatable="false" (see untranslatable.js): opt.drop leaves these
  // resources out (a target language), opt.untranslatable also writes them
  // back as the source file has them
  const left = namesByType((opt.drop || []).concat(opt.untranslatable ? opt.untranslatable.resources : []))
  const isLeft = (key) => {
    const value = resources[key]
    if (Array.isArray(value)) return left['string-array'].indexOf(key) > -1
    if (left.string.indexOf(key) > -1) return true // a name may hold a dot (error.one)
    const dot = key.lastIndexOf('.')
    const base = dot > 0 ? key.substring(0, dot) : key
    const suffix = dot > 0 ? key.substring(dot + 1) : ''
    if (/^(zero|one|two|few|many|other)$/.test(suffix)) return left.plurals.indexOf(base) > -1
    if (/^\d+$/.test(suffix)) return left['string-array'].indexOf(base) > -1
    return left.string.indexOf(key) > -1
  }

  Object.keys(resources).forEach((key) => {
    if (isLeft(key)) return
    if (typeof resources[key] !== 'string' && Array.isArray(resources[key])) {
      arrayElements.push({
        type: 'element',
        name: 'string-array',
        attributes: {
          name: key
        },
        elements: resources[key].map((arrItem) => ({
          type: 'element',
          name: 'item',
          elements: getElements(arrItem)
        }))
      })
    } else if (typeof resources[key] === 'string') {
      if (/\.(zero|one|two|few|many|other)$/.test(key)) {
        const lastDotIdx = key.lastIndexOf('.')
        const baseKey = key.substring(0, lastDotIdx)
        const plForm = key.substring(lastDotIdx + 1, key.length)

        let foundBaseElement = pluralElements.find((ele) => ele.attributes.name === baseKey)
        if (!foundBaseElement) {
          foundBaseElement = {
            type: 'element',
            name: 'plurals',
            attributes: {
              name: baseKey
            },
            elements: []
          }
          pluralElements.push(foundBaseElement)
        }
        foundBaseElement.elements.push({
          type: 'element',
          name: 'item',
          attributes: {
            quantity: plForm
          },
          elements: getElements(resources[key])
        })
      } else if (/\.\d+$/.test(key)) {
        const lastDotIdx = key.lastIndexOf('.')
        const baseKey = key.substring(0, lastDotIdx)
        const arrIdx = key.substring(lastDotIdx + 1, key.length)

        let foundBaseElement = arrayElements.find((ele) => ele.attributes.name === baseKey)
        if (!foundBaseElement) {
          foundBaseElement = {
            type: 'element',
            name: 'string-array',
            attributes: {
              name: baseKey
            },
            elements: []
          }
          arrayElements.push(foundBaseElement)
        }
        foundBaseElement.elements[arrIdx] = {
          type: 'element',
          name: 'item',
          elements: getElements(resources[key])
        }
      } else {
        if (resources[key].indexOf('<xliff:g ') > -1) {
          const jsxml = convert.xml2js('<root>' + resources[key] + '</root>', { compress: false })
          stringElements.push({
            type: 'element',
            name: 'string',
            attributes: {
              name: key
            },
            elements: jsxml.elements[0].elements
          })
        } else {
          stringElements.push({
            type: 'element',
            name: 'string',
            attributes: {
              name: key
            },
            elements: getElements(resources[key])
          })
        }
      }

      if (resources[key].indexOf('<xliff:g ') > -1 && !resAttr['xmlns:xliff']) {
        resAttr['xmlns:xliff'] = 'urn:oasis:names:tc:xliff:document:1.2'
      }
    }

    if (resources[key] && typeof resources[key] === 'object' && typeof resources[key].value === 'string' && typeof resources[key].comment === 'string') {
      if (/\.(zero|one|two|few|many|other)$/.test(key)) {
        const lastDotIdx = key.lastIndexOf('.')
        const baseKey = key.substring(0, lastDotIdx)
        const plForm = key.substring(lastDotIdx + 1, key.length)

        let foundBaseElement = pluralElements.find((ele) => ele.attributes.name === baseKey)
        if (!foundBaseElement) {
          foundBaseElement = {
            type: 'element',
            name: 'plurals',
            attributes: {
              name: baseKey
            },
            elements: []
          }
          pluralElements.push(foundBaseElement)
        }
        foundBaseElement.elements.push({
          type: 'element',
          name: 'item',
          attributes: {
            quantity: plForm
          },
          elements: getElements(resources[key].value)
        })
      } else if (/\.\d+$/.test(key)) {
        const lastDotIdx = key.lastIndexOf('.')
        const baseKey = key.substring(0, lastDotIdx)
        const arrIdx = key.substring(lastDotIdx + 1, key.length)

        let foundBaseElementWithComment = arrayElements.find((ele) => ele.attributes.name === baseKey)
        if (!foundBaseElementWithComment) {
          foundBaseElementWithComment = {
            type: 'element',
            name: 'string-array',
            attributes: {
              name: baseKey
            },
            elements: []
          }
          arrayElements.push(foundBaseElementWithComment)
        }
        foundBaseElementWithComment.elements[arrIdx] = {
          type: 'element',
          name: 'item',
          elements: getElements(resources[key].value)
        }
      } else {
        if (resources[key].value.indexOf('<xliff:g ') > -1) {
          const jsxml = convert.xml2js('<root>' + resources[key].value + '</root>', { compress: false })
          stringElements.push({
            type: 'element',
            name: 'string',
            attributes: {
              name: key
            },
            elements: jsxml.elements[0].elements
          })
        } else {
          const ele = {
            type: 'element',
            name: 'string',
            attributes: {
              name: key
            },
            elements: getElements(resources[key].value)
          }
          if (opt.comment === 'attribute') {
            ele.attributes.comment = resources[key].comment
          }
          stringElements.push(ele)
        }
      }
      comments.push(key)
    }
  })

  const removeFromArrayElements = []
  arrayElements.forEach((ele) => {
    if (ele.elements.length > 1 && ele.elements.filter((e) => e).length < ele.elements.length) {
      const subElements = ele.elements.filter((e) => e)
      subElements.forEach((subElement) => {
        const key = `${ele.attributes.name}.${ele.elements.indexOf(subElement)}`
        stringElements.push({
          type: 'element',
          name: 'string',
          attributes: {
            name: key
          },
          elements: subElement.elements
        })
      })
      removeFromArrayElements.push(ele)
    }
  })
  removeFromArrayElements.forEach((ele) => {
    arrayElements.splice(arrayElements.indexOf(ele), 1)
  })

  // // fallback for empty string-array elements
  // arrayElements.forEach((ele) => {
  //   for (let index = 0; index < ele.elements.length; index++) {
  //     if (!ele.elements[index]) {
  //       // fill empty elements
  //       ele.elements[index] = {
  //         type: 'element',
  //         name: 'item',
  //         elements: []
  //       }
  //     }
  //   }
  // })

  const res = stringElements.concat(arrayElements).concat(pluralElements)
  const kept = opt.untranslatable && opt.untranslatable.resources ? opt.untranslatable.resources : []
  if (kept.length > 0) {
    Object.keys(opt.untranslatable.attributes || {}).forEach((a) => {
      if (!resAttr[a]) resAttr[a] = opt.untranslatable.attributes[a]
    })
  }

  let xml = convert.js2xml({
    declaration: {
      attributes: declAttr
    },
    elements: [
      {
        type: 'element',
        name: 'resources',
        elements: res,
        attributes: resAttr
      }
    ]
  }, options)

  if (opt.comment === 'comment') {
    comments.forEach((key) => {
      const keyIndex = xml.indexOf(`name="${key}"`)
      if (keyIndex < 0) return
      const indexToAppend = keyIndex + xml.substring(keyIndex).indexOf('</string>') + 9
      if (indexToAppend < 0) return
      xml = [xml.slice(0, indexToAppend), ` <!-- ${resources[key].comment} -->`, xml.slice(indexToAppend)].join('')
    })
  }
  // the untranslated resources go back exactly as the source file has them,
  // at the end, so a rewrite never changes them
  if (kept.length > 0) {
    const block = kept.map((r) => options.spaces + r.source).join('\n')
    const close = xml.lastIndexOf('</resources>')
    xml = close > -1
      ? xml.substring(0, close).replace(/\s*$/, '') + '\n' + block + '\n' + xml.substring(close)
      : xml.replace(/<resources([^>]*?)\s*\/>/, (m, attrs) => `<resources${attrs}>\n${block}\n</resources>`)
  }
  if (cb) cb(null, xml)
  return xml
}

export default function js2asr (resources, opt, cb) {
  if (!cb && opt === undefined) {
    return new Promise((resolve, reject) => js2asrClb(resources, opt, (err, ret) => err ? reject(err) : resolve(ret)))
  }
  if (!cb && typeof opt !== 'function') {
    return new Promise((resolve, reject) => js2asrClb(resources, opt, (err, ret) => err ? reject(err) : resolve(ret)))
  }
  js2asrClb(resources, opt, cb)
}
