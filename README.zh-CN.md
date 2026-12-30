<p align="center" style="margin-bottom: -20px">
  <a href="http://docgeni.com" target="_blank"><img width="80px" height="80px" src="https://github.com/docgeni/docgeni/blob/master/.docgeni/public/assets/images/logo.png?raw=true" /></a>
</p>
<p align="center">
  <strong>Docgeni</strong>
</p>
<p align="center">
一个现代化，强大且开箱即用的 Angular 组件文档生成器，用于 Angular 组件库和普通的 Markdown 文档生成。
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

[English](https://github.com/docgeni/docgeni/blob/master/README.md) | 中文文档

## ✨ 特性
- 📦 开箱即用，CLI 初始化后即可开发调试，并在本地预览构建产物
- 🏡 Angular 组件文档，自动生成概览、示例与 API，支持在线预览和嵌入示例
- 🎨 内置 `default`、`angular`、`vue`、`react` 和 `ai` 主题，支持自定义主题与 `site` / `sidebar` 布局
- 📋 Markdown 扩展：提示容器、脚注、代码组、代码行标记、片段嵌入与内置组件
- 🧩 根据 OpenAPI 3.x 规范生成接口、模型与 Webhook 文档
- 🔍 内置本地全文搜索、SEO 元信息、sitemap 与构建时死链检查
- 🌍 多语言支持，可按语言定制站点配置，并支持 RTL 布局
- 🚀 强大的站点自定义能力，支持 CSR、SSG 与 SSR
- ⚡️ 构建性能优化：示例原地引用、可选 `prebuiltDir` 预编译库产物、`docgeni serve --only` 按组件/示例筛选、内容编译与 Angular 构建重叠及 SSG 预渲染路由裁剪

## 📖 文档
开始使用 Docgeni，可以去官网学习基础知识并搜索高级功能。
- [介绍](http://docgeni.com/guides/intro)
- [快速开始](http://docgeni.com/guides/getting-started)
- [导航与菜单](http://docgeni.com/guides/basic/nav-menu)
- [配置](http://docgeni.com/guides/configuration)

### 高级
- [自定义站点](http://docgeni.com/guides/advance/customize)
- [国际化](http://docgeni.com/guides/basic/i18n)

## 谁在使用 Docgeni?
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

## ☘️ 徽章
展示使用 docgeni 的徽章，可以添加如下的语法到 README 中：

```
[![docgeni](https://img.shields.io/badge/docs%20by-docgeni-348fe4)](https://github.com/docgeni/docgeni)
```

[![docgeni](https://img.shields.io/badge/docs%20by-docgeni-348fe4)](https://github.com/docgeni/docgeni)

## 🎉 版本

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

## 💻 开发

```bash
pnpm install   // 安装所有依赖
```

```bash
pnpm start              // 启动站点，监控文档和组件文件夹的修改重新生成站点
pnpm build              // 构建所有的包
pnpm build-deps         // 构建所有底层依赖的包
pnpm build:docs         // 构建文档站点

pnpm test               // 执行单元测试
```

## 💼 包

Package| Version| Links
---| --- | --- 
[`@docgeni/cli`](https://npmjs.com/package/@docgeni/cli) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Fcli/latest.svg)](https://npmjs.com/package/@docgeni/cli) | [![README](https://img.shields.io/badge/README--green.svg)](/packages/cli/README.md) 
[`@docgeni/core`](https://npmjs.com/package/@docgeni/core) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Fcore/latest.svg)](https://npmjs.com/package/@docgeni/core) | [![README](https://img.shields.io/badge/README--green.svg)](/packages/core/README.md) 
[`@docgeni/toolkit`](https://npmjs.com/package/@docgeni/toolkit) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Ftoolkit/latest.svg)](https://npmjs.com/package/@docgeni/toolkit)  | [![README](https://img.shields.io/badge/README--green.svg)](/packages/toolkit/README.md) 
[`@docgeni/template`](https://npmjs.com/package/@docgeni/template) | [![latest](https://img.shields.io/npm/v/%40docgeni%2Ftemplate/latest.svg)](https://npmjs.com/package/@docgeni/template)  | [![README](https://img.shields.io/badge/README--green.svg)](/packages/template/README.md) 

## 许可证

[MIT LICENSE](https://github.com/docgeni/docgeni/blob/master/LICENSE)
