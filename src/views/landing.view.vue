<script setup>
import { RouterLink } from 'vue-router'
import Panel from '../components/Panel.vue'
</script>

<template>
  <div class="page landing">
    <section class="hero">
      <div>
        <p class="eyebrow">Um jogo de literacia digital</p>
        <h1>Nem tudo é o que <em>parece.</em></h1>
        <p class="hero-lead">Uma imagem pode surpreender. Investigue as pistas, descubra sua origem e aprenda a olhar com mais atenção.</p>
        <div class="button-row">
          <RouterLink class="button button--primary" to="/cadastrar">Começar investigação →</RouterLink>
          <RouterLink class="button button--secondary" to="/entrar">Já tenho conta</RouterLink>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true"><span>?</span><span class="hero-glass">⌕</span><small>Olhe de novo.</small></div>
    </section>
    <section class="features" aria-labelledby="features-title">
      <p class="eyebrow">Como funciona</p>
      <h2 id="features-title">A curiosidade é sua melhor ferramenta.</h2>
      <div class="feature-grid">
        <Panel><span class="feature-number">01</span><h3>Observe</h3><p>Analise uma imagem real ou criada por IA, sem pressa para decidir.</p></Panel>
        <Panel><span class="feature-number">02</span><h3>Investigue</h3><p>Peça pistas e, se errar, tente novamente no mesmo desafio.</p></Panel>
        <Panel><span class="feature-number">03</span><h3>Aprenda</h3><p>Confira a explicação da origem e leve o aprendizado para a próxima rodada.</p></Panel>
      </div>
    </section>
  </div>
</template>
