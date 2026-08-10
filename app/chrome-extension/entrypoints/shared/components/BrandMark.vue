<template>
  <svg class="brand-mark" viewBox="0 0 128 128" aria-hidden="true" focusable="false">
    <rect class="brand-mark__plate" width="128" height="128" rx="28" />
    <path
      class="brand-mark__bridge brand-mark__bridge--primary"
      d="M60 38H48a26 26 0 0 0 0 52h12V76H48a12 12 0 0 1 0-24h12V38Z"
    />
    <path
      class="brand-mark__bridge brand-mark__bridge--secondary"
      d="M68 38h12a26 26 0 1 1 0 52H68V76h12a12 12 0 1 0 0-24H68V38Z"
    />
    <rect
      class="brand-mark__bridge brand-mark__bridge--primary"
      x="51"
      y="57"
      width="26"
      height="14"
      rx="7"
    />
  </svg>
</template>

<style scoped>
.brand-mark {
  display: block;
  width: 100%;
  height: 100%;
}

.brand-mark__plate {
  fill: #14201e;
}

.brand-mark__bridge--primary {
  fill: #62c8aa;
}

.brand-mark__bridge--secondary {
  fill: #edf7f4;
}
</style>
