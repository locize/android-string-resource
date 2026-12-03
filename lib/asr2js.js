import rdotjson from 'rdotjson'
import convert from 'xml-js'
import untranslatable from './untranslatable.js'
import namesByType from './namesByType.js'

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

const trim = (s, c) => {
  if (c === ']') c = '\\'
  if (c === '\\') c = '\\\\'
  return s.replace(new RegExp('^[' + c + ']+|[' + c + ']+$', 'g'), '')
}

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key)

const cleanupValue = (text, inner) => {
  closingTags.concat(singleTags).forEach((t) => {
    const regExp = new RegExp(`\\n {${inner ? '6' : '4'}}<${t}`, 'm')
    if (regExp.test(text)) {
      text = text.replace(regExp, `<${t}`)
      text = trim(text, '\n ')
    }
  })
  return text
}

const unescapeMap = {
  '\\\\&apos;': '\''
}

// plural items come from the raw path, so their escapes are decoded here, as Android does:
// an unescaped double quote only delimits, \n \t \uXXXX are decoded, any other \X is X
const decodeEscapes = (text) => typeof text === 'string'
  ? text.replace(/\\(u[0-9a-fA-F]{4}|.)|"/g, (m, esc) => {
    if (m === '"') return ''
    if (esc === 'n') return '\n'
    if (esc === 't') return '\t'
    if (esc.length === 5) return String.fromCharCode(parseInt(esc.slice(1), 16))
    return esc
  })
  : text

const unescape = (text) => {
  Object.keys(unescapeMap).forEach((ch) => {
    text = text.replace(new RegExp(ch, 'g'), unescapeMap[ch])
  })
  return text
}

function continueToParse (R, Rhtml, opt, cb, skip) {
  R.string = R.string || {}
  Rhtml = Rhtml || {}
  Rhtml.string = Rhtml.string || {}
  Rhtml.plurals = Rhtml.plurals || {}

  const res = {}
  Object.keys(R.string).forEach((k) => {
    if (skip.string.indexOf(k) > -1) return
    if (typeof R.string[k] === 'object') {
      res[k] = R.string[k].toString()
    } else {
      res[k] = R.string[k]
    }

    // an own key only: a name every object has (toString, constructor, valueOf, ...) would find a function here
    if (hasOwn(Rhtml.string, k) && Rhtml.string[k]) {
      let valueOfHtml = Rhtml.string[k]
      if (typeof valueOfHtml === 'object') valueOfHtml = valueOfHtml.toString()
      if (valueOfHtml.indexOf('<![CDATA[') < 0 && tagsRegex.test(valueOfHtml)) {
        res[k] = trim(cleanupValue(unescape(valueOfHtml)), '\n').trim()
      }
    }

    if (opt.comment && R.string[k].attr && R.string[k].attr.comment) {
      res[k] = {
        value: res[k],
        comment: R.string[k].attr.comment
      }
    } else if (opt.comment && R.string[k].comment) {
      res[k] = {
        value: res[k],
        comment: R.string[k].comment
      }
    }
  })

  if (R.array) {
    Object.keys(R.array).forEach((arrKey) => {
      if (skip['string-array'].indexOf(arrKey) > -1) return
      R.array[arrKey].forEach((item, idx) => {
        res[`${arrKey}.${idx}`] = item

        if (Rhtml.array && Rhtml.array[arrKey] && Rhtml.array[arrKey][idx]) {
          let valueOfHtml = Rhtml.array[arrKey][idx]
          if (typeof valueOfHtml === 'object') valueOfHtml = valueOfHtml.toString()
          if (valueOfHtml.indexOf('<![CDATA[') < 0 && tagsRegex.test(valueOfHtml)) {
            res[`${arrKey}.${idx}`] = trim(cleanupValue(unescape(valueOfHtml), true), '\n').trim()
          }
        }
      })
    })
  }

  if (!Rhtml.plurals || Object.keys(Rhtml.plurals).length === 0) return cb(null, res)

  try {
    Object.keys(Rhtml.plurals).forEach((key) => {
      if (skip.plurals.indexOf(key) > -1) return
      const result = convert.xml2js('<items>' + unescape(Rhtml.plurals[key].toString()) + '</items>', { compress: false })
      result.elements[0].elements.forEach((ele) => {
        res[`${key}.${ele.attributes.quantity}`] = decodeEscapes(ele.elements[0].text)
      })
    })
  } catch (err) {
    return cb(err)
  }
  cb(null, res)
}

const asrToJsClb = (str, opt, cb) => {
  if (typeof opt === 'function') {
    cb = opt
    // opt = { comment: 'right' };
    opt = {}
  }
  // opt = opt || { comment: 'right' };
  opt = opt || {}

  if (typeof str !== 'string') {
    return cb(new Error('The first parameter was not a string'))
  }

  opt.attr = opt.attr !== undefined ? opt.attr : true

  // translatable="false": Android never translates these, so they stay out
  // (by type and name: a string and a plurals may share a name)
  const skip = namesByType(opt.skipUntranslatable ? untranslatable(str).resources : [])

  const hasPossibleTags = str.indexOf('<![CDATA[') < 0 && tagsRegex.test(str)

  rdotjson(str, opt, (err, R) => {
    if (err) return cb(err)

    if (!hasPossibleTags && (!R.plurals || Object.keys(R.plurals).length === 0)) return continueToParse(R, null, opt, cb, skip)

    opt.xml = true
    rdotjson(str, opt, (err, Rhtml) => {
      delete opt.xml
      if (err) return cb(err)
      continueToParse(R, Rhtml, opt, cb, skip)
    })
  })
}

export default function asrToJs (str, opt, cb) {
  if (!cb && opt === undefined) {
    return new Promise((resolve, reject) => asrToJsClb(str, opt, (err, ret) => err ? reject(err) : resolve(ret)))
  }
  if (!cb && typeof opt !== 'function') {
    return new Promise((resolve, reject) => asrToJsClb(str, opt, (err, ret) => err ? reject(err) : resolve(ret)))
  }
  asrToJsClb(str, opt, cb)
}
