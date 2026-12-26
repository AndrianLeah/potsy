<template>
  <button><slot /></button>
</template>

<style scoped>
button { min-height: 44px; min-width: 44px; color: var(--act); font: var(--strong); text-align: left; transition: opacity .2s; }
button:disabled { opacity: .4; }
</style>
