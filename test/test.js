const expect = require('expect.js')
const fixtures = require('./fixtures')

function test (what, t) {
  describe(what, () => {
    it('index', t(require('../')[what]))
    it('direct', t(require('../cjs/' + what)))
  })
}

test('asr2js', (fn) => (done) => {
  fn(fixtures.example.asr, (err, res) => {
    expect(err).not.to.be.ok()
    expect(res).to.eql(fixtures.example.js)
    done()
  })
})

test('js2asr', (fn) => (done) => {
  fn(fixtures.example.js, (err, res) => {
    expect(err).not.to.be.ok()
    expect(res).to.eql(fixtures.example.asr)
    done()
  })
})

describe('xmlns tags', () => {
  test('asr2js', (fn) => (done) => {
    fn(fixtures.example_xmlns.asr, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example_xmlns.js)
      done()
    })
  })

  test('js2asr', (fn) => (done) => {
    fn(fixtures.example_xmlns.js, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example_xmlns.asr)
      done()
    })
  })
})

describe('promise', () => {
  test('asr2js', (fn) => (done) => {
    fn(fixtures.example.asr, {}).then((res) => {
      expect(res).to.eql(fixtures.example.js)
      done()
    })
  })

  test('js2asr', (fn) => (done) => {
    fn(fixtures.example.js).then((res) => {
      expect(res).to.eql(fixtures.example.asr)
      done()
    })
  })
})

describe('js2asr with options', () => {
  const js2asr = require('../cjs/js2asr')
  it('it should work as expected', (done) => {
    js2asr(fixtures.example.js, { indent: ' ' }, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example.asr.replace(/ {2}/g, ' '))
      done()
    })
  })
})

describe('asr2js with comments', () => {
  const asr2js = require('../cjs/asr2js')
  it('it should work as expected', (done) => {
    asr2js(fixtures.example_comment.asr, { comment: 'right' }, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example_comment.js)
      done()
    })
  })
})

describe('js2asr with comments', () => {
  test('js2asr', (fn) => (done) => {
    fn(fixtures.example_comment.js, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example_comment.asr)
      done()
    })
  })
})

describe('asr2js with comments as attribute', () => {
  const asr2js = require('../cjs/asr2js')
  it('it should work as expected', (done) => {
    asr2js(fixtures.example_comment2.asr, { comment: 'right' }, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example_comment2.js)
      done()
    })
  })
})

describe('js2asr with comments as attribute', () => {
  const js2asr = require('../cjs/js2asr')
  it('it should work as expected', (done) => {
    js2asr(fixtures.example_comment2.js, { comment: 'attribute' }, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql(fixtures.example_comment2.asr)
      done()
    })
  })
})

describe('js2asr with comments on string-array items', () => {
  const js2asr = require('../cjs/js2asr')
  it('it should work as expected', (done) => {
    js2asr({
      'planets_array.0': { value: 'Mercury', comment: 'c0' },
      'planets_array.1': { value: 'Venus', comment: 'c1' }
    }, { comment: 'comment' }, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string-array name="planets_array">\n    <item>Mercury</item>\n    <item>Venus</item>\n  </string-array>\n</resources>')
      done()
    })
  })
})

describe('js2asr with a null value', () => {
  const js2asr = require('../cjs/js2asr')
  it('it should not throw', (done) => {
    js2asr({ key1: 'Hello', keyNull: null }, { comment: 'comment' }, (err, res) => {
      expect(err).not.to.be.ok()
      expect(res).to.eql('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="key1">Hello</string>\n</resources>')
      done()
    })
  })
})

describe('asr2js callback invocation', () => {
  const asr2js = require('../cjs/asr2js')
  it('it should invoke the callback once even if it throws', (done) => {
    let calls = 0
    let thrown = null
    try {
      asr2js('<resources><plurals name="p"><item quantity="one">%s a</item><item quantity="other">%s b</item></plurals></resources>', { comment: 'right' }, () => {
        calls++
        throw new Error('user callback error')
      })
    } catch (e) {
      thrown = e
    }
    expect(thrown).to.be.ok()
    expect(calls).to.be(1)
    done()
  })
})

describe('backslashes', () => {
  const js = { path: 'C:\\temp\\new', literal: 'a\\nb', trailing: 'ends\\' }

  test('js2asr', (fn) => async () => {
    const xml = await fn(js)
    expect(xml).to.contain('<string name="path">C:\\\\temp\\\\new</string>')
    expect(await require('../').asr2js(xml)).to.eql(js)
  })
})

describe('escapes as Android reads them', () => {
  const { js2asr, asr2js } = require('../')
  const values = { nl: 'a\nb', tab: 'a\tb', path: 'C:\\temp', apos: "It's", quote: 'say "hi"', star: 'Star ★', nbsp: 'a\u00A0b', at: '@home', q: '?why' }

  it('round-trips strings, string-arrays and plurals', async () => {
    const js = {}
    Object.keys(values).forEach((k) => {
      js[`s_${k}`] = values[k]
      js[`arr_${k}.0`] = values[k]
      js[`pl_${k}.one`] = values[k]
      js[`pl_${k}.other`] = values[k]
    })
    const xml = await js2asr(js)
    expect(xml).to.contain('<string name="s_tab">a\\tb</string>')
    expect(xml).to.contain('<string name="s_at">\\@home</string>')
    expect(xml).to.contain('<string name="s_q">\\?why</string>')
    expect(await asr2js(xml)).to.eql(js)
  })

  it('decodes hand-written \\t and \\uXXXX, keeps an escaped backslash', async () => {
    const xml = '<resources><string name="u">Star \\u2605</string><string name="t">a\\tb</string><string name="nb">a\\u00A0b</string><string name="lit">C:\\\\u2605</string><string-array name="arr"><item>Star \\u2605</item></string-array><plurals name="p"><item quantity="one">Star \\u2605</item><item quantity="other">a\\nb \\"q\\"</item></plurals></resources>'
    expect(await asr2js(xml)).to.eql({ u: 'Star ★', t: 'a\tb', nb: 'a\u00A0b', lit: 'C:\\u2605', 'arr.0': 'Star ★', 'p.one': 'Star ★', 'p.other': 'a\nb "q"' })
  })

  it('keeps a non-breaking space written as an entity, skips a string without a name', async () => {
    const xml = '<resources><string name="km">10&#160;km</string><string>orphan</string></resources>'
    expect(await asr2js(xml)).to.eql({ km: '10\u00A0km' })
  })
})

describe('translatable="false"', () => {
  const { asr2js, js2asr, untranslatable } = require('../')
  const source = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources xmlns:tools="http://schemas.android.com/tools">',
    '  <string name="app_name" translatable="false">My &amp; App</string>',
    '  <string name="hello">Hello</string>',
    '  <string-array name="planets" translatable="false">',
    '    <item>Mercury</item>',
    '  </string-array>',
    '  <string-array name="colors">',
    '    <item>Red</item>',
    '  </string-array>',
    '  <plurals name="songs" translatable="false" tools:ignore="UnusedResources">',
    '    <item quantity="one">%d song</item>',
    '    <item quantity="other">%d songs</item>',
    '  </plurals>',
    '</resources>'
  ].join('\n')

  const names = (u) => u.resources.map((r) => `${r.type}:${r.name}`)

  it('untranslatable lists each resource as written and the xmlns attributes', () => {
    const u = untranslatable(source)
    expect(names(u)).to.eql(['string:app_name', 'string-array:planets', 'plurals:songs'])
    expect(u.resources[0].source).to.be('<string name="app_name" translatable="false">My &amp; App</string>')
    expect(u.resources[1].source).to.be('<string-array name="planets" translatable="false">\n    <item>Mercury</item>\n  </string-array>')
    expect(u.attributes).to.eql({ 'xmlns:tools': 'http://schemas.android.com/tools' })
  })

  it('untranslatable skips comments and never throws', () => {
    const odd = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<!DOCTYPE resources [<!ENTITY appname "MyApp">]>',
      '<resources>',
      '  <!-- <string name="old" translatable="false">Old</string> -->',
      '  <string name="title">&appname; & more</string>',
      "  <string name='brand' translatable='false'/>",
      '</resources>'
    ].join('\n')
    expect(names(untranslatable(odd))).to.eql(['string:brand'])
    expect(untranslatable('<resources><string name="a">A</string></resources>').resources).to.eql([])
    expect(untranslatable(undefined).resources).to.eql([])
  })

  it('untranslatable takes a CDATA section whole, reads <resources> outside comments, and any case of false', () => {
    const tricky = [
      '<!-- <resources xmlns:foo="urn:foo"> -->',
      '<resources xmlns:tools="http://schemas.android.com/tools">',
      '  <string name="link" translatable="false"><![CDATA[<a href="x">x</a></string>]]></string>',
      '  <string name="loud" translatable="FALSE">Loud</string>',
      '  <string name="hello">Hello</string>',
      '</resources>'
    ].join('\n')
    const u = untranslatable(tricky)
    expect(names(u)).to.eql(['string:link', 'string:loud'])
    expect(u.resources[0].source).to.be('<string name="link" translatable="false"><![CDATA[<a href="x">x</a></string>]]></string>')
    expect(u.attributes).to.eql({ 'xmlns:tools': 'http://schemas.android.com/tools' })
  })

  it('js2asr leaves out a kept name that holds a dot', async () => {
    const dotted = '<resources>\n  <string name="error.one" translatable="false">Error</string>\n</resources>'
    const xml = await js2asr({ 'error.one': 'Fehler', hello: 'Hallo' }, { drop: untranslatable(dotted).resources })
    expect(xml).not.to.contain('plurals')
    expect(await asr2js(xml)).to.eql({ hello: 'Hallo' })
  })

  it('asr2js leaves them out with skipUntranslatable, keeps them without', async () => {
    expect(await asr2js(source, { skipUntranslatable: true })).to.eql({ hello: 'Hello', 'colors.0': 'Red' })
    expect(Object.keys(await asr2js(source))).to.contain('app_name')
  })

  it('a string and a plurals of the same name are told apart', async () => {
    const both = [
      '<resources>',
      '  <string name="songs" translatable="false">Songs</string>',
      '  <plurals name="songs">',
      '    <item quantity="one">%d song</item>',
      '    <item quantity="other">%d songs</item>',
      '  </plurals>',
      '</resources>'
    ].join('\n')
    expect(await asr2js(both, { skipUntranslatable: true })).to.eql({ 'songs.one': '%d song', 'songs.other': '%d songs' })
    const xml = await js2asr({ songs: 'Lieder', 'songs.one': '%d Lied', 'songs.other': '%d Lieder' }, { drop: untranslatable(both).resources })
    expect(await asr2js(xml)).to.eql({ 'songs.one': '%d Lied', 'songs.other': '%d Lieder' })
  })

  it('js2asr drops them from a target language', async () => {
    const xml = await js2asr({ hello: 'Hallo', app_name: 'Meine App', 'planets.0': 'Merkur', 'songs.one': '%d Lied', 'colors.0': 'Rot' }, { drop: untranslatable(source).resources })
    expect(await asr2js(xml)).to.eql({ hello: 'Hallo', 'colors.0': 'Rot' })
  })

  it('js2asr writes them back into the source file unchanged, the same on every rewrite', async () => {
    const mixed = source.replace('</resources>', '  <string name="legal" translatable="false">Hello <b>World</b>&#8230;</string>\n</resources>')
    const first = await js2asr({ hello: 'Hello', app_name: 'changed', 'colors.0': 'Red' }, { untranslatable: untranslatable(mixed) })
    expect(first).to.contain('<resources xmlns:tools="http://schemas.android.com/tools">')
    expect(first).to.contain('<string name="app_name" translatable="false">My &amp; App</string>')
    expect(first).to.contain('<plurals name="songs" translatable="false" tools:ignore="UnusedResources">')
    expect(first).to.contain('<string name="legal" translatable="false">Hello <b>World</b>&#8230;</string>')
    expect(names(untranslatable(first))).to.eql(['string:app_name', 'string-array:planets', 'plurals:songs', 'string:legal'])
    expect(await asr2js(first, { skipUntranslatable: true })).to.eql({ hello: 'Hello', 'colors.0': 'Red' })
    const second = await js2asr({ hello: 'Hello', 'colors.0': 'Red' }, { untranslatable: untranslatable(first) })
    expect(second).to.be(first)
  })

  it('js2asr writes them back when nothing else is left', async () => {
    const xml = await js2asr({}, { untranslatable: untranslatable(source) })
    expect(names(untranslatable(xml))).to.eql(['string:app_name', 'string-array:planets', 'plurals:songs'])
    expect(xml).to.contain('</resources>')
  })
})

describe('names that every object has', () => {
  const { asr2js, js2asr } = require('../')
  // toString, constructor, valueOf, hasOwnProperty, ...: __proto__ is left out, as before
  const names = Object.getOwnPropertyNames(Object.prototype).filter((name) => name !== '__proto__')
  const resources = (...items) => `<resources>\n${items.map((item) => `  ${item}`).join('\n')}\n</resources>`

  it('asr2js reads a string named like a property of Object.prototype', async () => {
    for (const name of names) {
      const res = await asr2js(resources(`<string name="${name}">text of ${name}</string>`))
      expect(Object.keys(res)).to.eql([name])
      expect(res[name]).to.be(`text of ${name}`)
    }
  })

  it('asr2js reads them with html, comments and next to arrays and plurals of such names', async () => {
    const res = await asr2js(resources(
      '<string name="toString">Hello <b>bold</b></string> <!-- a comment -->',
      '<string name="constructor">plain</string>',
      '<string name="valueOf" translatable="false">brand</string>',
      '<string-array name="hasOwnProperty"><item>one</item><item>two</item></string-array>',
      '<plurals name="isPrototypeOf"><item quantity="one">a thing</item><item quantity="other">things</item></plurals>'
    ), { comment: 'right' })
    expect(res).to.eql({
      toString: { value: 'Hello <b>bold</b>', comment: 'a comment' },
      constructor: 'plain',
      valueOf: 'brand',
      'hasOwnProperty.0': 'one',
      'hasOwnProperty.1': 'two',
      'isPrototypeOf.one': 'a thing',
      'isPrototypeOf.other': 'things'
    })
    expect(await asr2js(resources('<string name="valueOf" translatable="false">brand</string>', '<string name="a">b</string>'), { skipUntranslatable: true })).to.eql({ a: 'b' })
  })

  it('read back what js2asr writes', async () => {
    const data = {}
    names.forEach((name) => { data[name] = `text of ${name}` })
    const res = await asr2js(await js2asr(data))
    expect(Object.keys(res).sort()).to.eql(names.slice().sort())
    names.forEach((name) => expect(res[name]).to.be(`text of ${name}`))
  })

  it('asr2js writes nothing onto the built-ins', async () => {
    await asr2js(resources('<string name="__proto__">x</string>', '<string name="toString">y</string>'))
    expect(Object.keys(Object.prototype)).to.eql([])
    expect(Object.getOwnPropertyNames(Object.prototype.toString).filter((name) => name !== 'length' && name !== 'name')).to.eql([])
    expect({}.value).to.be(undefined)
  })
})
