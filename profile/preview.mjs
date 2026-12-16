import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");

const MIME = {
  ".svg": "image/svg+xml; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderCardsHtml(config, mode) {
  const projects = (config.projects || []).slice(0, 4);
  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const items = projects
      .slice(i, i + 2)
      .map(
        (proj, j) =>
          `<a class="half" href="${escapeHtml(proj.url)}" target="_blank" rel="noreferrer"><img data-card="project-${i + j}" src="/cards/project-${i + j}-${mode}.svg" alt="${escapeHtml(proj.name)}"></a>`
      )
      .join("");
    projectRows.push(`<div class="row pair">${items}</div>`);
  }

  const links = (config.links || [])
    .slice(0, 4)
    .map(
      (link, i) =>
        `<a class="quarter" href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer"><img data-card="link-${i}" src="/cards/link-${i}-${mode}.svg" alt="${escapeHtml(link.label)}"></a>`
    )
    .join("");

  return `
    <img class="full" data-card="header" src="/cards/header-${mode}.svg" alt="Header">
    <img class="full" data-card="about" src="/cards/about-${mode}.svg" alt="About">
    <img class="full" data-card="stack" src="/cards/stack-${mode}.svg" alt="Stack">
    <div class="row pair">
      <img class="half" data-card="stats" src="/cards/stats-${mode}.svg" alt="Stats">
      <img class="half" data-card="languages" src="/cards/languages-${mode}.svg" alt="Languages">
    </div>
    <img class="full" data-card="streak" src="/cards/streak-${mode}.svg" alt="Streak">
    <img class="full" data-card="projects-header" src="/cards/projects-header-${mode}.svg" alt="Projects header">
    ${projectRows.join("\n")}
    <div class="row quads">${links}</div>
    <img class="full" data-card="footer" src="/cards/footer-${mode}.svg" alt="Footer">`;
}

function buildHtml(config) {
  const username = escapeHtml(config.username);
  const displayName = escapeHtml(config.displayName);
  const bio = escapeHtml(config.role);
  const location = escapeHtml(config.location || "India");
  const emailLink = (config.links || []).find((l) => String(l.url || "").startsWith("mailto:"));
  const email = emailLink ? escapeHtml(emailLink.url.replace(/^mailto:/, "")) : "";
  const extraLink = (config.links || []).find(
    (l) => l.slug !== "github" && l.slug !== "mail" && l.url && !l.url.endsWith(".com/")
  );

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${username} (${displayName}) · GitHub Preview</title>
  <style>
    :root, [data-theme="dark"] {
      --canvas: #0d1117;
      --canvas-header: #010409;
      --canvas-subtle: #161b22;
      --border: #30363d;
      --border-muted: #21262d;
      --fg: #e6edf3;
      --fg-muted: #8b949e;
      --accent: #2f81f7;
      --tab-underline: #f78166;
      --btn-bg: #21262d;
      --btn-border: #363b42;
      --btn-hover: #30363d;
      --badge-bg: #30363d;
    }
    [data-theme="light"] {
      --canvas: #ffffff;
      --canvas-header: #f6f8fa;
      --canvas-subtle: #f6f8fa;
      --border: #d0d7de;
      --border-muted: #d8dee4;
      --fg: #1f2328;
      --fg-muted: #656d76;
      --accent: #0969da;
      --tab-underline: #fd8c73;
      --btn-bg: #f6f8fa;
      --btn-border: rgba(31, 35, 40, 0.15);
      --btn-hover: #eef1f4;
      --badge-bg: rgba(175, 184, 193, 0.2);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
      background: var(--canvas);
      color: var(--fg);
      line-height: 1.5;
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }

    /* Top GitHub header */
    .gh-top {
      background: var(--canvas-header);
      border-bottom: 1px solid var(--border);
      padding: 12px 24px 0;
    }
    .gh-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 12px;
    }
    .gh-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--fg-muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .gh-logo { color: var(--fg); display: inline-flex; align-items: center; flex-shrink: 0; }
    .gh-user-crumb {
      font-size: 14px;
      font-weight: 600;
      color: var(--fg);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .gh-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .gh-search {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 32px;
      width: 240px;
      padding: 0 10px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--canvas);
      color: var(--fg-muted);
      font-size: 13px;
    }
    .kbd {
      margin-left: auto;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      padding: 0 5px;
      border: 1px solid var(--border);
      border-radius: 4px;
    }
    .theme-toggle {
      display: inline-flex;
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
      background: var(--btn-bg);
    }
    .theme-toggle button {
      border: 0;
      background: transparent;
      color: var(--fg-muted);
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .theme-toggle button.active {
      background: #e1141a;
      color: #ffffff;
    }
    .mini-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--border);
    }
    .preview-pill {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--border);
      color: var(--fg-muted);
      background: var(--canvas-subtle);
      white-space: nowrap;
    }

    /* Tabs bar */
    .gh-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
    }
    .gh-tab {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 8px 10px 10px;
      font-size: 14px;
      color: var(--fg);
      border-bottom: 2px solid transparent;
      white-space: nowrap;
    }
    .gh-tab svg { color: var(--fg-muted); }
    .gh-tab.active {
      font-weight: 600;
      border-bottom-color: var(--tab-underline);
    }
    .gh-tab.active svg { color: var(--fg); }
    .counter {
      font-size: 12px;
      font-weight: 500;
      padding: 1px 7px;
      border-radius: 999px;
      background: var(--badge-bg);
      color: var(--fg);
    }

    /* Main GitHub profile layout */
    .gh-layout {
      max-width: 1280px;
      margin: 28px auto 64px;
      padding: 0 28px;
      display: grid;
      grid-template-columns: 296px minmax(0, 1fr);
      gap: 28px;
      align-items: start;
    }

    /* Left profile sidebar */
    .sidebar { min-width: 0; }
    .avatar-wrap {
      position: relative;
      width: 100%;
      max-width: 296px;
      aspect-ratio: 1 / 1;
      border-radius: 50%;
      overflow: hidden;
      border: 2px solid var(--border);
      background: var(--canvas-subtle);
    }
    .avatar-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .names { margin: 16px 0 12px; }
    .fullname {
      margin: 0;
      font-size: 24px;
      line-height: 1.25;
      font-weight: 600;
      color: var(--fg);
    }
    .login {
      margin: 2px 0 0;
      font-size: 20px;
      line-height: 1.25;
      font-weight: 300;
      color: var(--fg-muted);
    }
    .edit-btn {
      width: 100%;
      padding: 6px 12px;
      margin: 4px 0 14px;
      border-radius: 6px;
      border: 1px solid var(--btn-border);
      background: var(--btn-bg);
      color: var(--fg);
      font-size: 14px;
      font-weight: 500;
      text-align: center;
      cursor: default;
    }
    .bio {
      margin: 0 0 14px;
      font-size: 15px;
      color: var(--fg);
    }
    .follow-row {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 14px;
      color: var(--fg-muted);
      margin-bottom: 16px;
    }
    .follow-row strong { color: var(--fg); font-weight: 600; }
    .meta-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 14px;
      color: var(--fg);
    }
    .meta-item {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .meta-item svg { color: var(--fg-muted); flex-shrink: 0; }
    .meta-item span, .meta-item a {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Right README box */
    .readme-box {
      border: 1px solid var(--border);
      border-radius: 6px;
      background: var(--canvas);
      overflow: hidden;
      min-width: 0;
    }
    .readme-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 18px;
      border-bottom: 1px solid var(--border-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12.5px;
      color: var(--fg-muted);
    }
    .readme-bar strong { color: var(--fg); font-weight: 600; }
    .readme-body {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .readme-body img { display: block; height: auto; }
    .full { width: 100%; }
    .row { display: flex; justify-content: space-between; align-items: stretch; gap: 2%; }
    .pair .half { width: 49%; }
    .pair a.half img { width: 100%; }
    .quads .quarter { width: 23.5%; }
    .quads a.quarter img { width: 100%; }

    @media (max-width: 900px) {
      .gh-layout { grid-template-columns: 1fr; padding: 0 16px; }
      .avatar-wrap { max-width: 140px; }
      .gh-search { display: none; }
    }
  </style>
</head>
<body>
  <header class="gh-top">
    <div class="gh-top-row">
      <div class="gh-left">
        <span class="icon-btn" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 5A.75.75 0 0 1 1.75 7h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 7.75ZM1.75 12h12.5a.75.75 0 0 1 0 1.5H1.75a.75.75 0 0 1 0-1.5Z"/></svg>
        </span>
        <span class="gh-logo" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>
        </span>
        <span class="gh-user-crumb">${username}</span>
        <span class="preview-pill">Local Preview</span>
      </div>
      <div class="gh-right">
        <div class="gh-search" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z"/></svg>
          <span>Type to search</span>
          <span class="kbd">/</span>
        </div>
        <div class="theme-toggle" role="group" aria-label="Theme">
          <button id="btn-dark" class="active" type="button">Dark</button>
          <button id="btn-light" type="button">Light</button>
        </div>
        <img class="mini-avatar" src="/avatar.jpg" alt="${displayName}">
      </div>
    </div>
    <nav class="gh-tabs" aria-label="User profile">
      <span class="gh-tab active">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M0 1.75A.75.75 0 0 1 .75 1h4.253c1.227 0 2.317.59 3 1.501A3.743 3.743 0 0 1 11.006 1h4.245a.75.75 0 0 1 .75.75v10.5a.75.75 0 0 1-.75.75h-4.507a2.25 2.25 0 0 0-1.591.659l-.622.621a.75.75 0 0 1-1.06 0l-.622-.621A2.25 2.25 0 0 0 5.258 13H.75a.75.75 0 0 1-.75-.75Zm7.251 10.324.004-5.073-.002-2.253A2.25 2.25 0 0 0 5.003 2.5H1.5v9h3.757a3.75 3.75 0 0 1 1.994.574ZM8.755 4.75l-.004 7.322a3.752 3.752 0 0 1 1.992-.572H14.5v-9h-3.495a2.25 2.25 0 0 0-2.25 2.25Z"/></svg>
        Overview
      </span>
      <span class="gh-tab">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z"/></svg>
        Repositories <span class="counter">0</span>
      </span>
      <span class="gh-tab">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1.75 0h12.5C15.216 0 16 .784 16 1.75v12.5A1.75 1.75 0 0 1 14.25 16H1.75A1.75 1.75 0 0 1 0 14.25V1.75C0 .784.784 0 1.75 0ZM1.5 1.75v12.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V1.75a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25ZM11.75 3a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-1.5 0v-7.5a.75.75 0 0 1 .75-.75Zm-8.25.75a.75.75 0 0 1 1.5 0v5.5a.75.75 0 0 1-1.5 0ZM8 3a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 3Z"/></svg>
        Projects
      </span>
      <span class="gh-tab">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="m8.878.392 5.25 3.045c.54.314.872.89.872 1.514v6.098a1.75 1.75 0 0 1-.872 1.514l-5.25 3.045a1.75 1.75 0 0 1-1.756 0l-5.25-3.045A1.75 1.75 0 0 1 1 11.049V4.951c0-.624.332-1.201.872-1.514L7.122.392a1.75 1.75 0 0 1 1.756 0ZM7.875 1.69l-4.63 2.685L8 7.133l4.755-2.758-4.63-2.685a.248.248 0 0 0-.25 0ZM2.5 5.677v5.372c0 .09.047.171.125.216l4.625 2.683V8.432Zm6.25 8.271 4.625-2.683a.25.25 0 0 0 .125-.216V5.677L8.75 8.432Z"/></svg>
        Packages
      </span>
      <span class="gh-tab">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z"/></svg>
        Stars <span class="counter">0</span>
      </span>
    </nav>
  </header>

  <main class="gh-layout">
    <aside class="sidebar">
      <div class="avatar-wrap">
        <img src="/avatar.jpg" alt="${displayName}">
      </div>
      <div class="names">
        <h1 class="fullname">${displayName}</h1>
        <p class="login">${username}</p>
      </div>
      <div class="edit-btn">Edit profile</div>
      <p class="bio">${bio}</p>
      <div class="follow-row">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 5.5a3.5 3.5 0 1 1 5.898 2.549 5.508 5.508 0 0 1 3.034 4.084.75.75 0 1 1-1.482.235 4 4 0 0 0-7.9 0 .75.75 0 0 1-1.482-.236A5.507 5.507 0 0 1 3.102 8.05 3.493 3.493 0 0 1 2 5.5ZM11 4a3.001 3.001 0 0 1 2.22 5.018 5.01 5.01 0 0 1 2.56 3.012.749.749 0 0 1-.885.954.752.752 0 0 1-.549-.514 3.507 3.507 0 0 0-2.522-2.372.75.75 0 0 1-.574-.73v-.352a.75.75 0 0 1 .416-.672A1.5 1.5 0 0 0 11 5.5.75.75 0 0 1 11 4Zm-5.5-.5a2 2 0 1 0-.001 3.999A2 2 0 0 0 5.5 3.5Z"/></svg>
        <span><strong>0</strong> followers · <strong>1</strong> following</span>
      </div>
      <div class="meta-list">
        <div class="meta-item">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="m12.596 11.596-3.535 3.536a1.5 1.5 0 0 1-2.122 0l-3.535-3.536a6.5 6.5 0 1 1 9.192-9.193 6.5 6.5 0 0 1 0 9.193Zm-1.06-8.132v-.001a5 5 0 1 0-7.072 7.072L8 14.07l3.536-3.534a5 5 0 0 0 0-7.072ZM8 9a2 2 0 1 1-.001-3.999A2 2 0 0 1 8 9Z"/></svg>
          <span>${location}</span>
        </div>
        ${email ? `<div class="meta-item">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1.75 2h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 14H1.75A1.75 1.75 0 0 1 0 12.25v-8.5C0 2.784.784 2 1.75 2ZM1.5 12.251c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V5.809L8.38 9.397a.75.75 0 0 1-.76 0L1.5 5.809v6.442Zm13-8.181v-.32a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25v.32L8 7.88Z"/></svg>
          <a href="mailto:${email}">${email}</a>
        </div>` : ""}
        ${extraLink ? `<div class="meta-item">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="m7.775 3.275 1.25-1.25a3.5 3.5 0 1 1 4.95 4.95l-2.5 2.5a3.5 3.5 0 0 1-4.95 0 .751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018 1.998 1.998 0 0 0 2.83 0l2.5-2.5a2.002 2.002 0 0 0-2.83-2.83l-1.25 1.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042Zm-4.69 9.64a1.998 1.998 0 0 0 2.83 0l1.25-1.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042l-1.25 1.25a3.5 3.5 0 1 1-4.95-4.95l2.5-2.5a3.5 3.5 0 0 1 4.95 0 .751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018 1.998 1.998 0 0 0-2.83 0l-2.5 2.5a1.998 1.998 0 0 0 0 2.83Z"/></svg>
          <a href="${escapeHtml(extraLink.url)}" target="_blank" rel="noreferrer">${escapeHtml(extraLink.url.replace(/^https?:\/\//, ""))}</a>
        </div>` : ""}
      </div>
    </aside>

    <section class="readme-box" aria-label="Profile README">
      <div class="readme-bar">
        <span>${username} / <strong>README.md</strong></span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61Zm.176 4.823L9.75 4.81l-6.286 6.287a.253.253 0 0 0-.064.108l-.558 1.953 1.953-.558a.253.253 0 0 0 .108-.064Zm1.238-3.763a.25.25 0 0 0-.354 0L10.811 3.75l1.439 1.44 1.263-1.263a.25.25 0 0 0 0-.354Z"/></svg>
      </div>
      <div class="readme-body">
        ${renderCardsHtml(config, "dark")}
      </div>
    </section>
  </main>

  <script>
    const setTheme = (mode) => {
      document.documentElement.setAttribute("data-theme", mode);
      document.getElementById("btn-dark").classList.toggle("active", mode === "dark");
      document.getElementById("btn-light").classList.toggle("active", mode === "light");
      document.querySelectorAll("img[data-card]").forEach((img) => {
        img.src = "/cards/" + img.dataset.card + "-" + mode + ".svg";
      });
    };
    document.getElementById("btn-dark").onclick = () => setTheme("dark");
    document.getElementById("btn-light").onclick = () => setTheme("light");
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    if (reqUrl.pathname === "/" || reqUrl.pathname === "/index.html") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-store" });
      res.end(buildHtml(config));
      return;
    }

    if (reqUrl.pathname === "/avatar.jpg") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      const avatarPath = path.resolve(ROOT, config.avatar || "profile/avatar.jpg");
      if (!avatarPath.startsWith(path.join(ROOT, "profile") + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      const data = await fs.readFile(avatarPath);
      const ext = path.extname(avatarPath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "image/jpeg", "Cache-Control": "no-store" });
      res.end(data);
      return;
    }

    if (reqUrl.pathname.startsWith("/cards/")) {
      const filename = path.basename(reqUrl.pathname);
      const resolved = path.resolve(path.join(CARDS_DIR, filename));
      if (!resolved.startsWith(CARDS_DIR + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      const data = await fs.readFile(resolved);
      const ext = path.extname(filename).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  } catch (err) {
    res.writeHead(500);
    res.end(`Preview error: ${err.message}`);
  }
});

const port = Number(process.env.PORT || 4173);
server.listen(port, "127.0.0.1", () => {
  console.log(`GitHub interface preview running at http://127.0.0.1:${port}`);
});

export { ROOT };
