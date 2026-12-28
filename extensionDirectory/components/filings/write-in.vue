<script>
/* Room to write on a petition: a text box on screen, and the text or blank lines in print. */
export default {
  props: {
    modelValue: { type: String, default: '' },
    blankLines: { type: Number, default: 3 },
    placeholder: { type: String, default: 'Type here...' },
  },
  emits: ['update:modelValue'],
};
</script>

<template>
  <div class="write-in">
    <textarea
      class="no-print"
      :value="modelValue"
      :placeholder="placeholder"
      @input="$emit('update:modelValue', $event.target.value)"
    ></textarea>
    <p v-if="modelValue.trim()" class="no-visible write-in__text">{{ modelValue }}</p>
    <template v-else>
      <div v-for="n in blankLines" :key="n" class="no-visible write-in__line"></div>
    </template>
  </div>
</template>
