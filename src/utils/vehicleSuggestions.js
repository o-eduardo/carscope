// Deriva a lista de modelos já cadastrados na garagem, para reaproveitar
// como sugestão ao cadastrar um novo veículo (ex: reutilizar "2008 Allure"
// ao cadastrar outro Peugeot em vez de redigitar o modelo).
export function getModelosConhecidos(veiculos, marca) {
  const seen = new Map(); // chave normalizada -> valor original (preserva grafia)
  for (const v of veiculos || []) {
    const modelo = (v.modelo || '').trim();
    if (!modelo) continue;
    if (marca && (v.marca || '').trim().toLowerCase() !== marca.trim().toLowerCase()) continue;
    const key = modelo.toLowerCase();
    if (!seen.has(key)) seen.set(key, modelo);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
