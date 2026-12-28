<script>
import { readGuide, toElements } from '../guide-text.mjs';
import pageBar from './page-bar.vue';

/*
 * How to use ExpungeVT. All the pages are here at once, and guide.css shows the one that the address
 * points to, so links, the Back button and links to a section work the way they do on any web page.
 */
export default {
  components: { pageBar },
  data: () => ({
    isReady: false,
    isOwnCopy: false,
    version: chrome.runtime.getManifest().version,
  }),
  async mounted() {
    const { menu, pages } = this.$refs;
    const guide = await readGuide();
    menu.append(toElements(guide.menu, guide));
    for (const [name, text] of guide.pages) {
      const page = document.createElement('article');
      page.id = name;
      page.append(toElements(text, guide, name));
      pages.append(page);
    }
    this.isReady = true;
    this.isOwnCopy = Boolean(guide.isOwnCopy);

    window.addEventListener('hashchange', this.markPage);
    // Chrome looked for the page before it was here, so have it look again
    location.replace(location.hash || `#${pages.firstElementChild.id}`);
    this.markPage();
  },
  methods: {
    markPage() {
      const { menu, pages } = this.$refs;
      const page =
        pages.querySelector(':scope > :is(:target, :has(:target))') ||
        pages.firstElementChild;
      const title = page.querySelector('h1')?.textContent || 'Guide';
      document.title = `${title} | ExpungeVT`;
      for (const link of menu.querySelectorAll('a')) {
        if (link.hash === `#${page.id}`) link.ariaCurrent = 'page';
        else link.ariaCurrent = null;
      }
    },
  },
};
</script>

<template>
  <page-bar title="Guide" :has-guide="false"></page-bar>
  <div class="guide">
    <nav class="guide__menu" ref="menu"></nav>
    <main class="guide__main">
      <p v-if="!isReady" class="guide__wait">Getting the latest guide…</p>
      <div class="guide__pages" ref="pages"></div>
      <p v-if="isOwnCopy" class="guide__own-copy">
        The latest guide couldn’t be reached, so this is the copy that came with
        version {{ version }}.
      </p>
    </main>
  </div>
</template>
