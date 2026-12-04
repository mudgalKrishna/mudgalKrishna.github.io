// Renders a blog post page. A post file only holds its Markdown and a data-slug;
// this script adds the header, metadata from blog/posts.js, maths, code and the table of contents.
(function () {
  'use strict';

  const LIBS = {
    marked: 'https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js',
    hljs: 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js',
    katex: 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js',
    katexCss: 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css'
  };
  // lesson ids in the 3D transformer, with the colour of their block
  const LESSON_NAMES = {
    tokens: ['Tokenization', '#F6EAD9'], embedding: ['Token embeddings', '#F4B3A2'], positional: ['Positional encoding', '#F6D58A'],
    attention: ['Self-attention', '#B9462F'], addnorm: ['Add & LayerNorm', '#E9A93B'], ffn: ['Feed-forward network', '#A99FD6'],
    residual: ['The residual stream', '#231B3B'], lmhead: ['Unembedding (LM head)', '#4B3B7C'], softmax: ['Softmax & sampling', '#EFD0AE'],
    loss: ['Cross-entropy & backprop', '#FDF8F2'], training: ['The training loop', '#5A48A8']
  };

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const $ = (s, el) => (el || document).querySelector(s);
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /[?&]drafts\b/.test(location.search);
  const posts = (window.BLOG_POSTS || []).filter(p => local || !p.draft);
  const slug = document.body.dataset.slug;
  const idx = posts.findIndex(p => p.slug === slug);
  const mdEl = $('#post-md');
  const md = mdEl ? mdEl.textContent.replace(/^\n/, '') : '';
  const meta = idx >= 0 ? posts[idx] : { slug, title: document.title.replace(/ · Krishna Mudgal$/, ''), date: '', tags: [], summary: '' };
  if (idx < 0) console.warn(`[blog] "${slug}" is not in blog/posts.js, so it has no date, tags or neighbours.`);

  function load(src) {
    return new Promise((res) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
  }
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = LIBS.katexCss;
  document.head.appendChild(css);
  if (!document.querySelector('link[rel="icon"]')) {
    const ic = document.createElement('link');
    ic.rel = 'icon'; ic.type = 'image/svg+xml';
    ic.href = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='6' y='6' width='52' height='52' fill='%23F7EEE6' stroke='%23231B3B' stroke-width='4'/><text x='32' y='42' font-family='Georgia,serif' font-weight='bold' font-size='26' fill='%23231B3B' text-anchor='middle'>KM</text></svg>";
    document.head.appendChild(ic);
  }

  // ---------- page frame ----------
  const words = md.split(/\s+/).length;
  const minutes = meta.minutes || Math.max(1, Math.round(words / 220));
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="paper-grain" aria-hidden="true"></div>
    <header class="site-header">
      <div class="wrap">
        <a class="brand" href="../index.html">Krishna Mudgal</a>
        <nav class="nav" aria-label="Primary">
          <a href="../index.html#writing">Learn</a>
          <a href="../blog.html" aria-current="page">Blog</a>
          <a href="../index.html#research">Research</a>
          <a class="optional" href="../index.html#projects">Projects</a>
          <a href="../index.html#contact">Contact</a>
        </nav>
      </div>
    </header>
    <div class="read-progress" aria-hidden="true"><i id="progress"></i></div>
    <main>
      <article>
        <div class="post-hero">
          <div class="wrap">
            <div class="crumbs label"><a href="../blog.html">Blog</a><span>/</span>${(meta.tags || []).map(t => `<a href="../blog.html#tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('<span>·</span>')}
              ${meta.draft ? '<span class="draft-stamp">Draft · only visible locally</span>' : ''}</div>
            <h1>${esc(meta.title)}</h1>
            ${meta.summary ? `<p class="lede">${esc(meta.summary)}</p>` : ''}
            <div class="meta-row"><span>Krishna Mudgal</span>${meta.date ? `<span>${esc(meta.date)}</span>` : ''}<span>${minutes} min read</span>${meta.substack ? `<a href="${esc(meta.substack)}" target="_blank" rel="noopener">Also on Substack ↗</a>` : ''}</div>
            ${meta.cover ? `<figure class="post-cover"><img src="../${esc(meta.cover)}" alt=""></figure>` : ''}
          </div>
        </div>
        <div class="wrap">
          <div class="post-layout">
            <nav class="toc" id="toc" aria-label="On this page"></nav>
            <div class="prose" id="prose"><p class="label">Loading…</p></div>
          </div>
        </div>
      </article>
      <div class="wrap"><div class="post-end" id="post-end"></div></div>
    </main>
    <footer><div class="wrap"><span>Krishna Mudgal · New Delhi, India</span><span><a href="../blog.html">All posts</a></span></div></footer>`);

  // ---------- markdown with maths ----------
  function renderMarkdown(src) {
    const code = [], math = [];
    // keep code out of the maths pass
    let s = src.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2(?=\n|$)/g, (m) => `\u0001${code.push(m) - 1}\u0001`)
      .replace(/`[^`\n]+`/g, (m) => `\u0001${code.push(m) - 1}\u0001`);
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, (m, t) => `%%MATH${math.push([t, true]) - 1}%%`)
      .replace(/(^|[^\\$\w])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\w)/g, (m, pre, t) => `${pre}%%MATH${math.push([t, false]) - 1}%%`);
    s = s.replace(/\u0001(\d+)\u0001/g, (m, i) => code[+i]);

    const renderer = {
      code(text, lang) {
        const l = (lang || '').trim().split(/\s+/)[0];
        let html = esc(text);
        if (window.hljs) {
          try { html = l && hljs.getLanguage(l) ? hljs.highlight(text, { language: l }).value : hljs.highlightAuto(text).value; } catch (e) {}
        }
        return `<div class="code-wrap"><div class="code-head"><span class="label">${esc(l || 'code')}</span><button class="mini-btn" type="button" data-copy>Copy</button></div><pre class="code"><code>${html}</code></pre></div>`;
      }
    };
    let html;
    if (window.marked) {
      marked.use({ renderer, gfm: true });
      html = marked.parse(s);
    } else {
      html = s.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('');
    }
    return html
      .replace(/<p>%%MATH(\d+)%%<\/p>/g, (m, i) => katexOut(math[+i][0], true))
      .replace(/%%MATH(\d+)%%/g, (m, i) => katexOut(math[+i][0], math[+i][1]));
  }
  function katexOut(tex, display) {
    if (!window.katex) return display ? `<pre>${esc(tex)}</pre>` : `<code>${esc(tex)}</code>`;
    try { return katex.renderToString(tex.trim(), { displayMode: display, throwOnError: false }); }
    catch (e) { return `<code>${esc(tex)}</code>`; }
  }

  function finish(prose) {
    // figures: a paragraph holding only an image becomes a captioned figure
    prose.querySelectorAll('p > img:only-child').forEach(img => {
      const p = img.parentNode;
      if (p.textContent.trim()) return;
      const fig = document.createElement('figure');
      const cap = img.getAttribute('title') || '';
      img.removeAttribute('title');
      img.loading = 'lazy';
      fig.appendChild(img);
      if (cap) { const fc = document.createElement('figcaption'); fc.innerHTML = cap.replace(/^(Fig(?:ure)?\.?\s*\d+\.?)/, '<b>$1</b>'); fig.appendChild(fc); }
      p.replaceWith(fig);
    });
    // callouts: > **Warning** … or > **Aside** …
    prose.querySelectorAll('blockquote').forEach(b => {
      const s = b.querySelector('p:first-child > strong:first-child');
      const k = s ? s.textContent.trim().toLowerCase() : '';
      if (/^(warning|careful|gotcha)/.test(k)) b.classList.add('warn');
      if (/^(aside|history|footnote)/.test(k)) b.classList.add('aside');
    });
    prose.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
    // headings: ids, numbers, table of contents
    const used = new Set(), items = [];
    let n2 = 0;
    prose.querySelectorAll('h2, h3').forEach(h => {
      let id = h.textContent.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'section';
      while (used.has(id)) id += '-x';
      used.add(id); h.id = id;
      if (h.tagName === 'H2') { n2++; h.insertAdjacentHTML('afterbegin', `<span class="num">${String(n2).padStart(2, '0')}</span>`); }
      items.push({ id, level: h.tagName === 'H2' ? 2 : 3, text: h.textContent.replace(/^\d{2}/, '').trim() });
    });
    const toc = $('#toc');
    if (items.length > 1) {
      toc.innerHTML = `<span class="label">On this page</span><ol>${items.map(i => `<li class="l${i.level}"><a href="#${i.id}">${esc(i.text)}</a></li>`).join('')}</ol>`;
      const links = new Map(items.map(i => [i.id, toc.querySelector(`a[href="#${i.id}"]`)]));
      const io = new IntersectionObserver((ents) => {
        ents.forEach(en => {
          if (!en.isIntersecting) return;
          links.forEach(a => a.classList.remove('on'));
          const a = links.get(en.target.id); if (a) a.classList.add('on');
        });
      }, { rootMargin: '-15% 0px -75% 0px' });
      items.forEach(i => io.observe(document.getElementById(i.id)));
    } else toc.remove();
    // copy buttons
    prose.addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      const txt = b.closest('.code-wrap').querySelector('code').innerText;
      const done = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, () => {}); else done();
    });
  }

  function endMatter() {
    const end = $('#post-end');
    let html = '';
    const L = meta.lesson && LESSON_NAMES[meta.lesson];
    if (L) {
      html += `<a class="lesson-link printed" href="../index.html#lesson/${esc(meta.lesson)}">
        <span class="sw" style="background:${L[1]}"></span>
        <span><span class="label">Goes with the lesson</span><h4>${esc(L[0])}</h4><p>Open it next to the 3D transformer, with the PyTorch.</p></span>
        <span class="label">Open ↗</span></a>`;
    }
    const newer = idx > 0 ? posts[idx - 1] : null, older = idx >= 0 && idx < posts.length - 1 ? posts[idx + 1] : null;
    const cell = (p, label) => p ? `<a href="${esc(p.slug)}.html"><span class="label">${label}</span><b>${esc(p.title)}</b></a>` : `<span><span class="label">${label}</span>Nothing yet</span>`;
    html += `<div class="pn">${cell(older, 'Older post')}${cell(newer, 'Newer post')}</div>`;
    end.innerHTML = html;
  }

  function progress() {
    const bar = $('#progress'), art = $('#prose');
    const upd = () => {
      const r = art.getBoundingClientRect(), total = r.height - window.innerHeight * 0.6;
      bar.style.width = Math.max(0, Math.min(1, -r.top / Math.max(1, total))) * 100 + '%';
    };
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  }

  Promise.all([load(LIBS.marked), load(LIBS.hljs), load(LIBS.katex)]).then(() => {
    const prose = $('#prose');
    prose.innerHTML = renderMarkdown(md);
    finish(prose);
    endMatter();
    progress();
    if (location.hash) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) t.scrollIntoView(); }
  });
})();
