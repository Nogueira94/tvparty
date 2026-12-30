/** What the bar of Order Up serves. Families sound alike on purpose. */
export interface MenuItem { id: number; name: string; base: MenuBase; mark: MenuMark }

const FAMILIES = {
  caipirinha: [['Caipirinha de limão', 'lemon'], ['Caipirinha de lima', 'lime'], ['Caipirinha de morango', 'strawberry'], ['Caipirinha de maracujá', 'passion_fruit'], ['Caipirinha de caju', 'cashew'], ['Caipirinha de abacaxi', 'pineapple']],
  caipiroska: [['Caipiroska de limão', 'lemon'], ['Caipiroska de lima', 'lime'], ['Caipiroska de morango', 'strawberry'], ['Caipiroska de maracujá', 'passion_fruit'], ['Caipiroska de kiwi', 'kiwi']],
  juice: [['Suco de laranja', 'orange'], ['Suco de lima', 'lime'], ['Suco de limão', 'lemon'], ['Suco de maracujá', 'passion_fruit'], ['Suco de manga', 'mango'], ['Suco de caju', 'cashew']],
  water: [['Água com gás', 'bubbles'], ['Água sem gás', 'nothing'], ['Água de coco', 'coconut'], ['Água da torneira', 'tap']],
  lemonade: [['Limonada', 'lemon'], ['Limonada suíça', 'milk'], ['Limonada sem limão', 'nothing'], ['Limonada com gás', 'bubbles']],
  beer: [['Chope claro', 'sun'], ['Chope escuro', 'moon'], ['Chope de vinho', 'grape'], ['Chope sem espuma', 'nothing']],
  coffee: [['Café com leite', 'milk'], ['Café com açúcar', 'sugar'], ['Café sem açúcar', 'nothing'], ['Café com canela', 'cinnamon']],
  pastry: [['Pastel de queijo', 'cheese'], ['Pastel de carne', 'meat'], ['Pastel de palmito', 'palm_heart'], ['Pastel de camarão', 'shrimp'], ['Pastel de vento', 'wind'], ['Pastel de pizza', 'tomato']],
  croquette: [['Coxinha de frango', 'chicken'], ['Coxinha de queijo', 'cheese'], ['Coxinha de camarão', 'shrimp'], ['Coxinha sem recheio', 'nothing']],
  skewer: [['Espetinho de carne', 'meat'], ['Espetinho de frango', 'chicken'], ['Espetinho de queijo', 'cheese'], ['Espetinho de coração', 'heart'], ['Espetinho de linguiça', 'sausage'], ['Espetinho de legumes', 'tomato']],
  snack_plate: [['Porção de batata', 'potato'], ['Porção de mandioca', 'cassava'], ['Porção de linguiça', 'sausage'], ['Porção de azeitona', 'olive'], ['Porção de camarão', 'shrimp'], ['Porção de amendoim', 'peanut']],
  bread: [['Pão de queijo', 'cheese'], ['Pão de alho', 'garlic'], ['Pão com ovo', 'egg'], ['Pão com linguiça', 'sausage'], ['Pão com nada', 'nothing']],
  broth: [['Caldinho de feijão', 'beans'], ['Caldinho de mandioca', 'cassava'], ['Caldinho de abóbora', 'pumpkin'], ['Caldinho de peixe', 'fish'], ['Caldinho de camarão', 'shrimp']],
  flan: [['Pudim de leite', 'milk'], ['Pudim de coco', 'coconut'], ['Pudim de abóbora', 'pumpkin']],
} as const;

export type MenuBase = keyof typeof FAMILIES;
export type MenuMark = (typeof FAMILIES)[MenuBase][number][1];

export const MENU_ITEMS: MenuItem[] = (Object.entries(FAMILIES) as [MenuBase, readonly (readonly [string, MenuMark])[]][])
  .flatMap(([base, list]) => list.map(([name, mark]) => ({ name, base, mark })))
  .map((item, id) => ({ id, ...item }));
