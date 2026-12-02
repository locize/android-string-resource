[![npm](https://img.shields.io/npm/v/android-string-resource.svg)](https://npmjs.org/package/android-string-resource)

## Download

The source is available for download from
[GitHub](https://github.com/locize/android-string-resource/archive/master.zip).
Alternatively, you can install using npm:

```sh
npm install --save android-string-resource
```

You can then `import` or `require()` android-string-resource as normal:

```js
import android from 'android-string-resource'
// or
const android = require('android-string-resource')

android.asr2js(xml, (err, res) => {})
```

Or you can direclty `import` or `require()` its functions:

```js
import asr2js from 'android-string-resource/asr2js'
// or
const asr2js = require('android-string-resource/cjs/asr2js')
```

## Usage

```js

const xml = `<resources>
  <string name="key1">Hello</string>
  <string name="key2">An application to manipulate and process asr documents</string>
  <string name="key.nested">asr Data Manager</string>
</resources>`

const js = {
  "key1": "Hello",
  "key2": "An application to manipulate and process asr documents",
  "key.nested": "asr Data Manager"
}

const asr2js = require('android-string-resource/asr2js')
asr2js(xml, (err, res) => {
  // res is like js
})

const js2asr = require('android-string-resource/js2asr')
js2asr(js, (err, res) => {
  // res is like xml
})

```

Omitting the callback returns a promise

```js
const resJs = await asr2js(xml)
const resXml = await js2asr(js)
// or
asr2js(xml).then((res) => {})
js2asr(js).then((res) => {})
```

## Strings marked `translatable="false"`

Android leaves a `<string>`, `<string-array>` or `<plurals>` with `translatable="false"` untranslated.
`untranslatable(xml)` lists them as `resources` (each with its `type`, `name` and `source` exactly as
written) and the `xmlns:` `attributes` of `<resources>` they may need. To keep them out of translation
and in the source file:

```js
import { asr2js, js2asr, untranslatable } from 'android-string-resource'

const source = untranslatable(sourceXml)
const js = await asr2js(sourceXml, { skipUntranslatable: true }) // without them

// a target language: leave them out
const deXml = await js2asr(deJs, { drop: source.resources })
// the source file: leave them out of the values and write them back unchanged, at the end
const enXml = await js2asr(enJs, { untranslatable: source })
```
