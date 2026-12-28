<!-- Changes between dark and light mode. theme.js does the work, so the button also works on a page
     without Vue: practice/pages.mjs reads it from here, and static/disclaimer.html has a copy. -->
<template>
  <button type="button" class="theme-switch">
    <svg class="theme-switch__sun" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" />
      <path
        d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7"
      />
    </svg>
    <svg class="theme-switch__moon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
    </svg>
    <span class="theme-switch__to-light">Switch to light mode</span>
    <span class="theme-switch__to-dark">Switch to dark mode</span>
  </button>
</template>
