<script setup lang="ts">
import { ref, watch } from 'vue'
import { get, set } from 'idb-keyval'
import { useApp, pictures } from '../../stores/app'
import Icon from './Icon.vue'
import { uid } from '../../shared/domain'
const props = defineProps<{ files: string[]; edit?: boolean }>(),
  emit = defineEmits<{ change: [files: string[]] }>()
const images = ref<string[]>([]),
  preview = ref(''),
  busy = ref(false),
  s = useApp()
watch(
  () => props.files,
  async (xs) => {
    try {
      images.value = await Promise.all(
        xs.map((x) =>
          x.startsWith('PIC')
            ? get<string>(x, pictures()).then((u) => u || '')
            : Promise.resolve('./' + x),
        ),
      )
    } catch {
      s.say('图片加载失败')
    }
  },
  { immediate: true },
)
async function upload(e: Event) {
  const input = e.target as HTMLInputElement,
    files = Array.from(input.files || [])
  input.value = ''
  if (props.files.length + files.length > 3) return s.say('最多上传 3 张图片')
  busy.value = true
  try {
    const ids = [...props.files]
    for (const file of files) {
      if (!file.type.startsWith('image/') || file.size > 15000000) throw Error()
      const img = await createImageBitmap(file),
        k = Math.min(1, 1280 / Math.max(img.width, img.height)),
        canvas = document.createElement('canvas')
      canvas.width = Math.round(k * img.width)
      canvas.height = Math.round(k * img.height)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      img.close()
      const key = uid('PIC')
      await set(key, canvas.toDataURL('image/jpeg', 0.8), pictures())
      ids.push(key)
    }
    emit('change', ids)
  } catch {
    s.say('请选择有效的 15 MB 以内图片，并允许本地存储')
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="photos">
    <div v-for="(image, i) in images" :key="image + i">
      <button @click="preview = image"><img :src="image" alt="凭证照片" /></button
      ><button
        v-if="edit"
        class="remove"
        aria-label="移除图片"
        @click="
          emit(
            'change',
            files.filter((_, j) => i !== j),
          )
        "
      >
        ×
      </button>
    </div>
    <label v-if="edit && files.length < 3"
      ><Icon name="Camera" />{{ busy ? '处理中…' : '添加图片'
      }}<input type="file" accept="image/*" multiple :disabled="busy" @change="upload"
    /></label>
  </div>
  <div v-if="preview" class="veil" @click="preview = ''">
    <img :src="preview" alt="点击关闭" style="max-width: 100%; max-height: 90%" />
  </div>
</template>
<style scoped>
.photos {
  display: flex;
  gap: 10px;
}
.photos div,
.photos label {
  width: 28%;
  position: relative;
  aspect-ratio: 1.45;
}
.photos img,
.photos button:first-child {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 9px;
  position: absolute;
  inset: 0;
}
.photos label {
  border: 1px dashed #bbc8d4;
  border-radius: 9px;
  display: grid;
  justify-items: center;
  align-content: center;
  background: #f7faff;
  color: #58697d;
  font-size: 12px;
}
.photos input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.remove {
  position: absolute;
  top: -6px;
  right: -6px;
  background: #364453;
  color: white;
  border-radius: 50%;
  width: 18px;
  height: 18px;
}
</style>
