<template>
  <div class="not-found">
    <h1>Page not found</h1>
    <p>The page you're looking for doesn't exist or has moved.</p>
    <RouterLink class="not-found__link" to="/">Back to Home</RouterLink>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
  padding: 3rem 0;
}

.not-found h1 {
  font-family: var(--shell-serif);
  font-size: 2rem;
  font-weight: 700;
  margin: 0;
  color: var(--shell-text);
}

.not-found p {
  margin: 0;
  color: var(--shell-text-muted);
}

.not-found__link {
  margin-top: 0.5rem;
  padding: 0.6rem 1.4rem;
  border-radius: 10px;
  background: var(--shell-green);
  color: #fff;
  font-weight: 600;
  text-decoration: none;
}
</style>
