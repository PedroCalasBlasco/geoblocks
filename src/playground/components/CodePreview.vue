<template>
  <div class="pg-code-preview">
    <div class="pg-code-preview__toolbar">
      <span>{{ props.title ?? tx(TEXT.code) }}</span>
      <button type="button" class="pg-code-preview__copy" @click="copyCode">
        {{ tx(isCopied ? TEXT.copied : TEXT.copy) }}
      </button>
    </div>
    <pre class="pg-code-preview__pre"><code>{{ props.code }}</code></pre>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

const TEXT = {
  code: { es: 'Código', en: 'Code' },
  copy: { es: 'Copiar', en: 'Copy' },
  copied: { es: 'Copiado ✓', en: 'Copied ✓' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  code: string
  /** Cabecera, p. ej. el nombre del archivo. Por defecto, «Código». */
  title?: string
}>()

const { tx } = usePlaygroundText()

const isCopied = ref(false)

async function copyCode(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.code)
    isCopied.value = true
    setTimeout(() => (isCopied.value = false), 1500)
  } catch {
    isCopied.value = false
  }
}
</script>

<style scoped lang="scss">
.pg-code-preview {
  border: 1px solid var(--pg-border);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--pg-code-bg);

  &__toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    font-size: 0.72rem;
    color: var(--pg-text-muted);
    border-bottom: 1px solid var(--pg-border);
  }

  &__copy {
    border: 1px solid var(--pg-border);
    background: none;
    color: inherit;
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 0.72rem;
    cursor: pointer;

    &:hover {
      background-color: var(--pg-surface-muted);
    }
  }

  &__pre {
    margin: 0;
    padding: 12px;
    overflow-x: auto;
    font-size: 0.8rem;
    line-height: 1.5;
    color: var(--pg-code-text);
  }
}
</style>
