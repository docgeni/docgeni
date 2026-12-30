<p align="center" style="margin-bottom: -20px">
  <a href="http://docgeni.com" target="_blank"><img width="80px" height="80px" src="https://github.com/docgeni/docgeni/blob/master/.docgeni/public/assets/images/logo.png?raw=true" /></a>
</p>
<p align="center">
  <strong>Docgeni</strong>
</p>
<p align="center">
A modern, powerful and out of the box documentation generator for Angular components lib and markdown docs.
</p>

[![docgeni](https://img.shields.io/badge/docs%20by-docgeni-348fe4)](https://github.com/docgeni/docgeni)
[![CircleCI](https://circleci.com/gh/docgeni/docgeni.svg?style=shield)](https://circleci.com/gh/docgeni/docgeni)
[![Coverage Status][coveralls-image]][coveralls-url]
[![npm (scoped)](https://img.shields.io/npm/v/@docgeni/cli?style=flat)](https://www.npmjs.com/package/@docgeni/cli)
[![npm](https://img.shields.io/npm/dm/@docgeni/cli)](https://www.npmjs.com/package/@docgeni/cli)
[![npm](https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square
)](https://github.com/prettier/prettier)


[coveralls-image]: https://coveralls.io/repos/github/docgeni/docgeni/badge.svg?branch=master
[coveralls-url]: https://coveralls.io/github/docgeni/docgeni?branch=master

English | [中文文档](https://github.com/docgeni/docgeni/blob/master/README.zh-CN.md)

## ✨ Features
- 📦 Out of the box: initialize with the CLI, develop locally, and preview the build output
- 🏡 Angular component docs with generated overview, examples, and API pages, live previews, and embeddable examples
- 🎨 Built-in themes (`default`, `angular`, `vue`, `react`, and `ai`), custom themes, and `site` / `sidebar` layouts
- 📋 Markdown extensions: callout containers, footnotes, code groups, line markers, snippet embeds, and built-in components
- 🧩 OpenAPI 3.x documentation for operations, models, and webhooks
- 🔍 Built-in local full-text search, SEO metadata, sitemap, and build-time dead link checks
- 🌍 Multi-language support with per-locale site configuration and RTL layouts
- 🚀 Powerful site customization (HTML, assets, components, and more) with CSR, SSG, and SSR
- ⚡️ Build performance: in-place example references, optional `prebuiltDir` library output, `docgeni serve --only` component/example filtering, overlapped content compilation and trimmed SSG prerender routes

## 📖 Documentation
Get started with Docgeni, learn the fundamentals and explore advanced topics on our documentation website.
- [Introduce](http://docgeni.com/guides/intro)
- [Getting Started](http://docgeni.com/guides/getting-started)
- [Navigation & Menu](http://docgeni.com/guides/basic/nav-menu)
- [Configuration](http://docgeni.com/guides/configuration)

### Advanced
- [Customize Site](http://docgeni.com/guides/advance/customize)
- [I18n](http://docgeni.com/guides/basic/i18n)

## Who are using Docgeni?

<table style="margin-top: 20px;">
  <tr>
    <td width="160" align="center" style="padding: 20px">
      <a target="_blank" href="https://pingcode.com?utm_source=github-docgeni">
        <img src="https://cdn.worktile.com/static/portal/assets/images/logos/square.png" height="40"/>
        <br />
        <strong>PingCode</strong>
      </a>
    </td>
    <td width="160" align="center" style="padding: 20px">
       <a target="_blank" href="https://worktile.com?utm_source=github-docgeni">
        <img src="https://cdn.worktile.com/static/charm/assets/images/team_logo.png" height="40"/>
        <br />
        <strong>Worktile</strong>
      </a>
    </td>
    <td width="160" align="center"  style="padding: 20px">
      <a target="_blank" href="https://github.com/worktile/ngx-planet">
        <img src="https://cdn.worktile.com/open-sources/ngx-tethys/logos/tethys.png" height="40" />
        <br />
        <strong>ngx-planet</strong>
      </a>
    </td> 
  </tr>
</table>

## ☘️ Badge
Show the world you're using docgeni?
Add a README badge to show it via: 

```
[![docgeni](https://img.shields.io/badge/docs%20by-docgeni-348fe4)](https://github.com/docgeni/docgeni)
```

[![docgeni](https://img.shields.io/badge/docs%20by-docgeni-348fe4)](https://github.com/docgeni/docgeni)

## 🎉 Versions

@docgeni/*| @angular/*| Description
---| --- | --- 
<0.5.x|>=9.0 <=13.0 | -
\>0.5.x|>=10.0 <=13.0 | -
1.0.x|>=10.0 <=13.0 | -
1.1.x|>=10.0 <=13.0 | -
2.0.x|>=12.0 <=14.0 | -
2.1.x| 15.x | -
2.2.x| 16.x | -
2.3.0| 17.x | -
2.4.0| 18.x | -
2.5.0| 19.x | -
2.6.0| 20.x | -
2.7.0| 21.x | -


## 💻 Development

```bash
pnpm install   // install dependencies for all packages
```

```bash
pnpm start              // build docs, watch docs change and start site project
pnpm build              // build all packages
pnpm build-deps         // build all deps packages
pnpm build:docs         // build docs & site project

pnpm test               // run test cases
```

## 💼 Packages

Package| Version| Links
---| --- | --- 
[`@docgeni/cli`](https://npmjs.com/package/@docgeni/cli) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Fcli/latest.svg)](https://npmjs.com/package/@docgeni/cli) | [![README](https://img.shields.io/badge/README--green.svg)](/packages/cli/README.md) 
[`@docgeni/core`](https://npmjs.com/package/@docgeni/core) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Fcore/latest.svg)](https://npmjs.com/package/@docgeni/core) | [![README](https://img.shields.io/badge/README--green.svg)](/packages/core/README.md) 
[`@docgeni/toolkit`](https://npmjs.com/package/@docgeni/toolkit) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Ftoolkit/latest.svg)](https://npmjs.com/package/@docgeni/toolkit)  | [![README](https://img.shields.io/badge/README--green.svg)](/packages/toolkit/README.md) 
[`@docgeni/template`](https://npmjs.com/package/@docgeni/template) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Ftemplate/latest.svg)](https://npmjs.com/package/@docgeni/template)  | [![README](https://img.shields.io/badge/README--green.svg)](/packages/template/README.md) 

## LICENSE

[MIT LICENSE](https://github.com/docgeni/docgeni/blob/master/LICENSE)
