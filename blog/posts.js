// Every post on the blog, newest first. Read by blog.html, the post pages and the home page.
//
// To add a post:
//   1. copy blog/_template.html to blog/<slug>.html and write the post in it (Markdown)
//   2. add an entry below with the same slug
//
//   slug     file name without .html
//   date     shown as written, e.g. 'Nov 2026'
//   minutes  reading time; leave it out and the post page estimates it
//   tags     short lowercase words, used by the filter on blog.html
//   lesson   optional id of a lesson in the 3D transformer (tokens, embedding, attention, ffn, …)
//   cover    optional image path, relative to the site root, e.g. 'images/titans-loss.png'
//   draft    true keeps a post off the live site; it still shows when you open the files locally
//   substack optional link to the same post on Substack
window.BLOG_POSTS = [
  {
    slug: 'titans-long-context-memory',
    title: 'Can AI Remember Over 2 Million Tokens? The Problem with Long-Context Memory',
    date: 'May 2026',
    minutes: 11,
    tags: ['titans', 'memory', 'long-context', 'pytorch'],
    summary: "Why attention can't hold a long context, how Google's Titans learns to memorize at test time, and the whole architecture (LMM, MAC, MAG, MAL) built from scratch in PyTorch.",
    lesson: 'attention',
    substack: 'https://mudgalkrishna.substack.com/p/can-ai-remember-over-2-million-tokens'
  },
  {
    slug: 'how-this-blog-works',
    title: 'What a post on this blog can hold',
    date: 'Oct 2026',
    minutes: 4,
    tags: ['meta', 'attention'],
    summary: 'A sample post that uses every format the blog supports: code, maths, figures, notes, tables and links back into the 3D transformer.',
    lesson: 'attention',
    draft: true
  }
];
