<script setup>
defineProps({
  stage: { type: String, required: true },
})
</script>

<template>
  <svg v-if="stage === 'seedling'" class="growth-plant" viewBox="0 0 160 190">
    <rect x="34" y="144" width="92" height="14" rx="5" fill="#a8532f" />
    <path d="M40 156 L120 156 L110 188 Q108 190 80 190 Q52 190 50 188 Z" fill="var(--shell-orange)" />
    <ellipse cx="80" cy="150" rx="38" ry="5" fill="#5b4330" />
    <g class="growth-plant__sway growth-plant__sway--sm">
      <path d="M80 150 Q77 140 80 130" stroke="var(--shell-green)" stroke-width="4" fill="none" stroke-linecap="round" />
      <ellipse cx="71" cy="132" rx="9" ry="5" transform="rotate(-30 71 132)" fill="var(--shell-green)" />
      <ellipse cx="89" cy="132" rx="9" ry="5" transform="rotate(30 89 132)" fill="var(--shell-green)" />
    </g>
  </svg>

  <svg v-else-if="stage === 'sprout'" class="growth-plant" viewBox="0 0 160 190">
    <rect x="34" y="144" width="92" height="14" rx="5" fill="#a8532f" />
    <path d="M40 156 L120 156 L110 188 Q108 190 80 190 Q52 190 50 188 Z" fill="var(--shell-orange)" />
    <ellipse cx="80" cy="150" rx="38" ry="5" fill="#5b4330" />
    <g class="growth-plant__sway growth-plant__sway--md">
      <path d="M80 150 Q75 115 80 95" stroke="var(--shell-green)" stroke-width="4.5" fill="none" stroke-linecap="round" />
      <ellipse cx="66" cy="135" rx="11" ry="6" transform="rotate(-35 66 135)" fill="var(--shell-green)" />
      <ellipse cx="94" cy="135" rx="11" ry="6" transform="rotate(35 94 135)" fill="var(--shell-green)" />
      <ellipse cx="68" cy="105" rx="10" ry="5.5" transform="rotate(-25 68 105)" fill="var(--shell-green)" />
      <ellipse cx="92" cy="105" rx="10" ry="5.5" transform="rotate(25 92 105)" fill="var(--shell-green)" />
    </g>
  </svg>

  <svg v-else-if="stage === 'budding'" class="growth-plant" viewBox="0 0 160 190">
    <rect x="34" y="144" width="92" height="14" rx="5" fill="#a8532f" />
    <path d="M40 156 L120 156 L110 188 Q108 190 80 190 Q52 190 50 188 Z" fill="var(--shell-orange)" />
    <ellipse cx="80" cy="150" rx="38" ry="5" fill="#5b4330" />
    <g class="growth-plant__sway growth-plant__sway--md">
      <path d="M80 150 Q74 100 80 72" stroke="var(--shell-green)" stroke-width="5" fill="none" stroke-linecap="round" />
      <ellipse cx="62" cy="128" rx="13" ry="7" transform="rotate(-35 62 128)" fill="var(--shell-green)" />
      <ellipse cx="98" cy="118" rx="13" ry="7" transform="rotate(30 98 118)" fill="var(--shell-green)" />
      <ellipse cx="66" cy="95" rx="11" ry="6" transform="rotate(-30 66 95)" fill="var(--shell-green)" />
      <g class="growth-plant__bud">
        <path d="M80 80 Q70 78 72 66 Q80 70 80 80Z" fill="var(--shell-green)" />
        <path d="M80 80 Q90 78 88 66 Q80 70 80 80Z" fill="var(--shell-green)" />
        <circle cx="80" cy="68" r="11" fill="var(--growth-bud)" />
      </g>
    </g>
  </svg>

  <svg v-else-if="stage === 'blooming'" class="growth-plant" viewBox="0 0 160 190">
    <rect x="34" y="144" width="92" height="14" rx="5" fill="#a8532f" />
    <path d="M40 156 L120 156 L110 188 Q108 190 80 190 Q52 190 50 188 Z" fill="var(--shell-orange)" />
    <ellipse cx="80" cy="150" rx="38" ry="5" fill="#5b4330" />
    <g class="growth-plant__sway growth-plant__sway--lg">
      <path d="M80 150 Q73 95 80 65" stroke="var(--shell-green)" stroke-width="5" fill="none" stroke-linecap="round" />
      <ellipse cx="60" cy="125" rx="14" ry="7.5" transform="rotate(-35 60 125)" fill="var(--shell-green)" />
      <ellipse cx="100" cy="115" rx="14" ry="7.5" transform="rotate(30 100 115)" fill="var(--shell-green)" />
      <ellipse cx="64" cy="90" rx="12" ry="6.5" transform="rotate(-25 64 90)" fill="var(--shell-green)" />
      <g class="growth-plant__flower" style="transform-origin:80px 60px">
        <ellipse cx="80" cy="42" rx="11" ry="16" fill="var(--growth-bud)" />
        <ellipse cx="80" cy="42" rx="11" ry="16" fill="var(--growth-bud)" transform="rotate(72 80 60)" />
        <ellipse cx="80" cy="42" rx="11" ry="16" fill="var(--growth-bud)" transform="rotate(144 80 60)" />
        <ellipse cx="80" cy="42" rx="11" ry="16" fill="var(--growth-bud)" transform="rotate(216 80 60)" />
        <ellipse cx="80" cy="42" rx="11" ry="16" fill="var(--growth-bud)" transform="rotate(288 80 60)" />
        <circle cx="80" cy="60" r="7" fill="var(--shell-orange)" />
      </g>
    </g>
  </svg>

  <svg v-else class="growth-plant" viewBox="0 0 160 190">
    <rect x="34" y="144" width="92" height="14" rx="5" fill="#a8532f" />
    <path d="M40 156 L120 156 L110 188 Q108 190 80 190 Q52 190 50 188 Z" fill="var(--shell-orange)" />
    <ellipse cx="80" cy="150" rx="38" ry="5" fill="#5b4330" />
    <g class="growth-plant__sway growth-plant__sway--lg">
      <path d="M80 150 Q70 90 80 55" stroke="var(--shell-green)" stroke-width="5.5" fill="none" stroke-linecap="round" />
      <path d="M80 110 Q95 100 100 85" stroke="var(--shell-green)" stroke-width="3.5" fill="none" stroke-linecap="round" />
      <ellipse cx="58" cy="122" rx="15" ry="8" transform="rotate(-35 58 122)" fill="var(--shell-green)" />
      <ellipse cx="102" cy="112" rx="14" ry="7.5" transform="rotate(30 102 112)" fill="var(--shell-green)" />
      <ellipse cx="62" cy="85" rx="12" ry="6.5" transform="rotate(-25 62 85)" fill="var(--shell-green)" />
      <g class="growth-plant__flower growth-plant__flower--full" style="transform-origin:80px 48px">
        <ellipse cx="80" cy="26" rx="13" ry="19" fill="var(--growth-bud)" />
        <ellipse cx="80" cy="26" rx="13" ry="19" fill="var(--growth-bud)" transform="rotate(60 80 48)" />
        <ellipse cx="80" cy="26" rx="13" ry="19" fill="var(--growth-bud)" transform="rotate(120 80 48)" />
        <ellipse cx="80" cy="26" rx="13" ry="19" fill="var(--growth-bud)" transform="rotate(180 80 48)" />
        <ellipse cx="80" cy="26" rx="13" ry="19" fill="var(--growth-bud)" transform="rotate(240 80 48)" />
        <ellipse cx="80" cy="26" rx="13" ry="19" fill="var(--growth-bud)" transform="rotate(300 80 48)" />
        <circle cx="80" cy="48" r="8" fill="var(--shell-orange)" />
      </g>
      <g class="growth-plant__flower growth-plant__flower--small" style="transform-origin:100px 85px">
        <ellipse cx="100" cy="72" rx="7" ry="10" fill="var(--growth-bud)" />
        <ellipse cx="100" cy="72" rx="7" ry="10" fill="var(--growth-bud)" transform="rotate(90 100 85)" />
        <ellipse cx="100" cy="72" rx="7" ry="10" fill="var(--growth-bud)" transform="rotate(180 100 85)" />
        <ellipse cx="100" cy="72" rx="7" ry="10" fill="var(--growth-bud)" transform="rotate(270 100 85)" />
        <circle cx="100" cy="85" r="4" fill="var(--shell-orange)" />
      </g>
      <g class="growth-plant__sparkles">
        <circle cx="50" cy="40" r="2.5" class="growth-plant__sparkle growth-plant__sparkle--a" />
        <circle cx="112" cy="55" r="2" class="growth-plant__sparkle growth-plant__sparkle--b" />
        <circle cx="96" cy="20" r="2" class="growth-plant__sparkle growth-plant__sparkle--c" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.growth-plant {
  --growth-bud: #e3a98f;
  width: 100%;
  height: 100%;
}

.growth-plant__sway {
  transform-origin: 80px 150px;
  animation: sway-md 4s ease-in-out infinite;
}
.growth-plant__sway--sm {
  animation-name: sway-sm;
  animation-duration: 3.2s;
}
.growth-plant__sway--lg {
  animation-name: sway-lg;
  animation-duration: 4.6s;
}

.growth-plant__bud {
  transform-origin: 80px 74px;
  animation: bud-pulse 2.4s ease-in-out infinite;
}

.growth-plant__flower {
  animation: bloom-breathe 3.4s ease-in-out infinite;
}
.growth-plant__flower--small {
  animation-duration: 2.8s;
}

.growth-plant__sparkle {
  fill: var(--shell-orange);
  animation: sparkle-twinkle 1.8s ease-in-out infinite;
}
.growth-plant__sparkle--b {
  animation-delay: 0.5s;
}
.growth-plant__sparkle--c {
  animation-delay: 1s;
}

@keyframes sway-sm {
  0%, 100% { transform: rotate(-1.5deg); }
  50% { transform: rotate(1.5deg); }
}
@keyframes sway-md {
  0%, 100% { transform: rotate(-2.5deg); }
  50% { transform: rotate(2.5deg); }
}
@keyframes sway-lg {
  0%, 100% { transform: rotate(-3deg); }
  50% { transform: rotate(3deg); }
}
@keyframes bud-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}
@keyframes bloom-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}
@keyframes sparkle-twinkle {
  0%, 100% { opacity: 0.2; transform: scale(0.6); }
  50% { opacity: 1; transform: scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .growth-plant__sway,
  .growth-plant__bud,
  .growth-plant__flower,
  .growth-plant__sparkle {
    animation: none;
  }
}
</style>
