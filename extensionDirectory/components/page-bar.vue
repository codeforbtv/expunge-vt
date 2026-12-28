<script>
import guideLink from './guide-link.vue';
import themeSwitch from './theme-switch.vue';

/* The bar at the top of the petitions page, the edit page and the guide. Each page puts its own buttons in it. */
export default {
  components: { guideLink, themeSwitch },
  props: {
    title: { type: String, required: true },
    hasGuide: { type: Boolean, default: true },
  },
};
</script>

<template>
  <div class="header-bar-wrapper no-print">
    <div class="header-bar brand-bar">
      <img class="brand-bar__logo" src="/images/logo-48.svg" alt="" />
      <h1>{{ title }}</h1>
      <div class="header-bar__controls">
        <slot></slot>
        <guide-link v-if="hasGuide" class="plate plate--button"></guide-link>
        <theme-switch></theme-switch>
      </div>
    </div>
  </div>
</template>
