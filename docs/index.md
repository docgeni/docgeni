---
title: 首页
order: 10
hero:
  title: Docgeni
  description: 开箱即用的 Angular 组件文档生成工具
  banner: [./assets/images/home/banner.png, ./assets/images/home/dark-banner.png]
  actions:
    - text: 快速上手
      link: /guides/intro/getting-started
      btnShape: round
    - text: 介绍
      link: /guides/intro
      btnType: outline-primary-light
      btnShape: square
features:
  - icon: ./assets/images/home/feature1.png
    title: 开箱即用
    description: 根据目录结构自动生成导航和菜单，同时通过命令行工具帮助开发者零成本上手，让你快速开始文档编写和组件开发
  - icon: ./assets/images/home/feature2.png
    title: 为 Angular 组件开发而生
    description: 独立的 Angular 组件预览体验，组件概览，示例，API，丰富的 Markdown 扩展，使文档编写起来更简单，支持同时存在多个类库 
  - icon: ./assets/images/home/feature3.png
    title: 多种主题与灵活布局
    description: 内置默认、Angular、Vue、React 和 AI 五套主题，支持自定义主题，并可通过 themeConfig 灵活配置布局、导航、目录与搜索
  - icon: ./assets/images/home/feature4.png
    title: 强大的自定义能力
    description: 提供了 publicDir 实现自定义 HTML，资源，样式等功能，同时还支持定义根模块元数据以及完全自定义的站点
  - icon: ./assets/images/home/feature5.png
    title: 组件 API 自动生成
    description: 基于 TypeScript 类型定义和注释自动生成组件 API，维护代码和文档始终如一
  - icon: ./assets/images/home/feature6.png
    title: 多语言支持
    description: 文档与站点配置可按语言定制，支持 RTL 布局和无刷新切换语言
---

 ## 快速上手

切换到已有的项目中，执行如下命令：

```bash
$ npx @docgeni/cli init
# 或者 
$ docgeni init 
# 或者
$ ng add @docgeni/cli
```
初始化后，使用`npm run start:docs`启动文档站点，浏览器打开`http://127.0.0.1:4600` 即可访问。

点击 [快速上手](http://docgeni.com/guides/intro/getting-started) 了解更多。
## 参与贡献
欢迎一起参与贡献 Docgeni: https://github.com/docgeni/docgeni

