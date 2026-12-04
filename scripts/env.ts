// Carrega o .env se ele existir (desenvolvimento). Em produção (Coolify, Docker etc.)
// não há .env: as variáveis já vêm do ambiente e este arquivo não faz nada.
try {
  process.loadEnvFile(".env");
} catch {
  // sem .env: segue com as variáveis de ambiente do sistema
}
