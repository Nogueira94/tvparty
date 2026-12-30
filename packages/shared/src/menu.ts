/** What the bar of "Sai um Chope!" serves. Families sound alike on purpose. */
export interface MenuItem { id: number; name: string; base: MenuBase; mark: MenuMark }

const FAMILIES = {
  caipirinha: [['Caipirinha de limão', 'limao'], ['Caipirinha de lima', 'lima'], ['Caipirinha de morango', 'morango'], ['Caipirinha de maracujá', 'maracuja'], ['Caipirinha de caju', 'caju'], ['Caipirinha de abacaxi', 'abacaxi']],
  caipiroska: [['Caipiroska de limão', 'limao'], ['Caipiroska de lima', 'lima'], ['Caipiroska de morango', 'morango'], ['Caipiroska de maracujá', 'maracuja'], ['Caipiroska de kiwi', 'kiwi']],
  suco: [['Suco de laranja', 'laranja'], ['Suco de lima', 'lima'], ['Suco de limão', 'limao'], ['Suco de maracujá', 'maracuja'], ['Suco de manga', 'manga'], ['Suco de caju', 'caju']],
  agua: [['Água com gás', 'gas'], ['Água sem gás', 'nada'], ['Água de coco', 'coco'], ['Água da torneira', 'torneira']],
  limonada: [['Limonada', 'limao'], ['Limonada suíça', 'leite'], ['Limonada sem limão', 'nada'], ['Limonada com gás', 'gas']],
  chope: [['Chope claro', 'sol'], ['Chope escuro', 'lua'], ['Chope de vinho', 'uva'], ['Chope sem espuma', 'nada']],
  cafe: [['Café com leite', 'leite'], ['Café com açúcar', 'acucar'], ['Café sem açúcar', 'nada'], ['Café com canela', 'canela']],
  pastel: [['Pastel de queijo', 'queijo'], ['Pastel de carne', 'carne'], ['Pastel de palmito', 'palmito'], ['Pastel de camarão', 'camarao'], ['Pastel de vento', 'vento'], ['Pastel de pizza', 'tomate']],
  coxinha: [['Coxinha de frango', 'frango'], ['Coxinha de queijo', 'queijo'], ['Coxinha de camarão', 'camarao'], ['Coxinha sem recheio', 'nada']],
  espetinho: [['Espetinho de carne', 'carne'], ['Espetinho de frango', 'frango'], ['Espetinho de queijo', 'queijo'], ['Espetinho de coração', 'coracao'], ['Espetinho de linguiça', 'linguica'], ['Espetinho de legumes', 'tomate']],
  porcao: [['Porção de batata', 'batata'], ['Porção de mandioca', 'mandioca'], ['Porção de linguiça', 'linguica'], ['Porção de azeitona', 'azeitona'], ['Porção de camarão', 'camarao'], ['Porção de amendoim', 'amendoim']],
  pao: [['Pão de queijo', 'queijo'], ['Pão de alho', 'alho'], ['Pão com ovo', 'ovo'], ['Pão com linguiça', 'linguica'], ['Pão com nada', 'nada']],
  caldinho: [['Caldinho de feijão', 'feijao'], ['Caldinho de mandioca', 'mandioca'], ['Caldinho de abóbora', 'abobora'], ['Caldinho de peixe', 'peixe'], ['Caldinho de camarão', 'camarao']],
  pudim: [['Pudim de leite', 'leite'], ['Pudim de coco', 'coco'], ['Pudim de abóbora', 'abobora']],
} as const;

export type MenuBase = keyof typeof FAMILIES;
export type MenuMark = (typeof FAMILIES)[MenuBase][number][1];

export const MENU_ITEMS: MenuItem[] = (Object.entries(FAMILIES) as [MenuBase, readonly (readonly [string, MenuMark])[]][])
  .flatMap(([base, list]) => list.map(([name, mark]) => ({ name, base, mark })))
  .map((item, id) => ({ id, ...item }));
