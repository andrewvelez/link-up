/**
 * @author Andrew Velez
 * @license SPDX-License-Identifier: MIT OR Apache-2.0
 * @description Defines routes for the PWA files embedded in the executable.
 */

import { parse } from 'node:path'

const icons = new Bun.Glob('images/**/*.{png,svg}')

/** @param {string} filename The embedded file name. */
function publicPaths (filename) {
  switch (filename) {
    case 'default.html': {
      return ['/', '/default', '/default.html', '/index', '/index.html']
    }
    case 'global.css': {
      return ['/styles/global.css']
    }
    case 'open-props.min.css': {
      return ['/external/open-props.min.css']
    }
    case 'manifest.json': {
      return ['/manifest.json']
    }
    case 'THIRD-PARTY-NOTICES.txt': {
      return ['/third-party-notices.txt']
    }
    case 'sw.min.mjs': {
      return ['/sw.min.js']
    }
  }

  if (icons.match(filename)) {
    return [filename.replace('images/', '/icons/')]
  }
  const { dir, name, ext } = parse(filename)
  if (dir) {
    return []
  }
  if (ext === '.html') {
    return [
      `/${name[0].toUpperCase()}${name.slice(1)}`,
      `/${name}`,
      `/${filename}`
    ]
  }
  if (ext === '.js') {
    return [`/js/${filename}`]
  }
  if (ext === '.css') {
    return [`/components/${name}/${filename}`]
  }
  return []
}

const assets = Bun.embeddedFiles.flatMap(file => {
  const { name } = /** @type {File} */ (file)
  const serve = () => new Response(file)
  return publicPaths(name).map(path => [path, { GET: serve, HEAD: serve }])
})

export const routes = {
  ...Object.fromEntries(assets),
  '/*': () => new Response('Not found', { status: 404 })
}
