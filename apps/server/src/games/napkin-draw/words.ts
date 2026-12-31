import { isRecord, isTexts } from '../../content/deck.js';
import type { Deck } from '../../content/deck.js';

export interface Category { id: string; label: string; words: string[] }

const list = (text: string) => text.split(',').map((w) => w.trim().replace(/\s+/g, ' ')).filter(Boolean);

/** Things a finger can draw. After a "|" come other names that also count. */
export const CATEGORIES: Category[] = [
  { id: 'animals', label: 'Animais', words: list(`
    cachorro, gato, elefante, girafa, leão, zebra, jacaré|crocodilo, tartaruga, cobra|serpente, coelho, porco, vaca, cavalo, galinha,
    pato, peixe, tubarão, baleia, polvo, caranguejo|siri, borboleta, abelha, aranha, formiga, joaninha, caracol|caramujo, minhoca, sapo|perereca, morcego, coruja,
    pinguim, flamingo, papagaio|arara, avestruz, macaco, urso, canguru, camelo|dromedário, rinoceronte, hipopótamo, ovelha|carneiro, bode|cabra, rato|camundongo, esquilo, raposa,
    lobo, golfinho, cavalo-marinho, estrela-do-mar, água-viva|medusa, lula, escorpião, mosquito|pernilongo, barata, ouriço|porco-espinho, dinossauro, pavão, burro|jumento, bicho-preguiça|preguiça, tamanduá`) },
  { id: 'food', label: 'Comes e bebes', words: list(`
    pizza, hambúrguer, cachorro-quente, batata frita|batatas fritas, sorvete, picolé, bolo de aniversário|bolo, brigadeiro, pipoca, chocolate, biscoito|bolacha, rosquinha|donut, pudim, pirulito,
    bala, algodão-doce, banana, maçã, uva, abacaxi, melancia, morango, laranja, limão, cereja, abacate, coco, cenoura, milho,
    tomate, cebola, pimenta, cogumelo, alface, brócolis, ovo frito|ovo, pão, queijo, manteiga|margarina, macarrão|espaguete, lasanha, sushi, taco, churrasco|espetinho, feijoada,
    sopa, salada, sanduíche|misto-quente, panqueca, café, chá, leite, suco, cerveja|chope, vinho, refrigerante, água de coco, milk-shake, coxinha, camarão`) },
  { id: 'objects', label: 'Objetos', words: list(`
    guarda-chuva|sombrinha, óculos, relógio, chave, cadeira, mesa, cama, sofá, abajur|luminária, lâmpada, vela, espelho, escada, martelo, tesoura,
    agulha, balde, vassoura, escova de dentes, pente, sabonete, papel higiênico, vaso sanitário|privada, chuveiro, banheira, geladeira, fogão, panela, frigideira, garfo,
    faca, colher, garrafa, xícara|caneca, mochila, mala, carteira, sapato|tênis, chinelo|sandália, meia, chapéu, boné, gravata, vestido, calça, camiseta|camisa,
    luva, anel, coroa, televisão|TV, celular|telefone, computador|notebook, controle remoto, fone de ouvido, câmera, microfone, ventilador, ímã, cadeado, lápis,
    caneta, livro, régua, mapa, carta|envelope, presente, balão|bexiga, pipa, bússola, telescópio, violão|guitarra, piano, bateria, tambor, bicicleta, carro,
    moto, ônibus, caminhão, trem, avião, helicóptero, foguete, barco, submarino, trator, patinete, skate, semáforo|sinaleira, extintor, âncora`) },
  { id: 'places', label: 'Lugares', words: list(`
    praia, fazenda, castelo, igreja, hospital, escola, aeroporto, cinema, circo, zoológico, museu, biblioteca, farmácia, padaria, mercado|supermercado,
    posto de gasolina|posto, prisão|cadeia, cemitério, floresta|mata, deserto, montanha, vulcão, ilha, cachoeira, caverna, ponte, farol, parque de diversões|parque, estádio, piscina,
    academia, restaurante, bar|boteco, hotel, elevador, banheiro, cozinha, sala de aula, jardim, casa na árvore, iglu, oca, polo norte, Paris, Egito,
    Japão, Nova York, Veneza, Lua, espaço|espaço sideral, fundo do mar, labirinto, acampamento, rodoviária, túnel, rua, moinho, cidade, arranha-céu|prédio, pizzaria`) },
  { id: 'professions', label: 'Profissões', words: list(`
    médico|médica, dentista, bombeiro|bombeira, policial, cozinheiro|chef|cozinheira, professor|professora, astronauta, pintor|pintora, cantor|cantora, dançarino|bailarina|bailarino|dançarina, mágico|mágica, palhaço|palhaça, pescador|pescadora, fazendeiro|fazendeira|agricultor, jardineiro|jardineira,
    pedreiro|pedreira, carteiro|carteira, garçom|garçonete, cabeleireiro|cabeleireira|barbeiro, motorista, piloto|pilota, marinheiro|marinheira, soldado, juiz|juíza, detetive, cientista, fotógrafo|fotógrafa, jogador de futebol|jogadora de futebol|jogador, DJ, salva-vidas,
    veterinário|veterinária, costureira|costureiro|alfaiate, encanador|encanadora, eletricista, mecânico|mecânica, taxista, padeiro|padeira, açougueiro|açougueira, enfermeira|enfermeiro, surfista, boxeador|boxeadora|lutador, mergulhador|mergulhadora, tatuador|tatuadora, youtuber, faxineira|faxineiro,
    lixeiro|gari, apicultor|apicultora, mineiro|mineradora|minerador, rei, pirata`) },
  { id: 'actions', label: 'Ações', words: list(`
    dormir, correr, pular, nadar, voar, cair, chorar, rir, gritar, cantar, dançar, comer, beber, cozinhar, pescar,
    dirigir, ler, escrever, pintar, desenhar, tomar banho, escovar os dentes, pentear o cabelo, lavar a louça, varrer, passar roupa, regar as plantas, soltar pipa, andar de bicicleta|pedalar, jogar bola|jogar futebol,
    pular corda, escalar, mergulhar, remar, surfar, esquiar, acampar, abraçar, beijar, casar, brigar, espirrar, roncar, sonhar, bocejar,
    pensar, tirar foto|fotografar, tirar selfie, falar no telefone|telefonar, ver televisão|assistir televisão, abrir a porta, subir a escada, cortar o cabelo, martelar, plantar, brindar, assoprar velas|apagar velas, fazer a barba|barbear, puxar ferro|malhar|levantar peso, tomar sol`) },
  { id: 'movies', label: 'Filmes e desenhos', words: list(`
    Titanic, Homem-Aranha, Batman, Super-Homem|Superman, Homem de Ferro, Hulk, Thor, Mulher-Maravilha, Capitão América, O Rei Leão, Procurando Nemo|Nemo, Frozen, Shrek, Toy Story, Carros,
    Ratatouille, Up: Altas Aventuras|Up, Branca de Neve, Cinderela, A Pequena Sereia|Ariel, A Bela e a Fera, Aladdin, Pinóquio, Peter Pan, Dumbo, Bambi, King Kong, Godzilla, Jurassic Park|Parque dos Dinossauros, E.T.,
    Star Wars|Guerra nas Estrelas, Harry Potter, O Senhor dos Anéis, Piratas do Caribe, Indiana Jones, Rocky, Matrix, Drácula, Frankenstein, Caça-Fantasmas, Tom e Jerry, Os Simpsons|Simpsons, Bob Esponja, Pokémon|Pikachu, Scooby-Doo,
    Turma da Mônica|Mônica, Cebolinha, Chaves, Mickey|Mickey Mouse, Pato Donald, Snoopy, Garfield, Pernalonga, Os Smurfs|Smurfs, Minions, Kung Fu Panda, A Era do Gelo, Avatar, Transformers, Esqueceram de Mim`) },
  { id: 'sports', label: 'Esportes e jogos', words: list(`
    futebol, vôlei|voleibol, basquete, tênis, pingue-pongue|tênis de mesa, natação, surfe, skate, boxe, judô|caratê|karatê, capoeira, ginástica, atletismo|corrida, maratona, ciclismo,
    golfe, beisebol, futebol americano, esgrima, arco e flecha, hipismo, Fórmula 1, boliche, sinuca|bilhar, xadrez, dama|damas, dominó, baralho|cartas, dardos, videogame,
    peteca, queimada, amarelinha, pega-pega, esconde-esconde, cabo de guerra, pula-pula|cama elástica, ioiô, pião, bola de gude, quebra-cabeça, cubo mágico, jogo da velha, forca|jogo da forca, roleta,
    escalada, paraquedas|paraquedismo, asa-delta, rapel, mergulho, remo, canoagem|caiaque, esqui, patinação, medalha, troféu|taça, pênalti, cesta, rede, apito`) },
  { id: 'brazil', label: 'Coisas do Brasil', words: list(`
    Cristo Redentor, Pão de Açúcar, Carnaval, samba, festa junina, fogueira, quadrilha, bandeirinha|bandeirinhas, trio elétrico, escola de samba, berimbau, pandeiro, cavaquinho, caipirinha, pão de queijo,
    açaí, tapioca, acarajé, pastel, caldo de cana|garapa, guaraná, rapadura, paçoca, pé de moleque, pamonha, cuscuz, farofa, jaca, caju, chimarrão|cuia,
    filtro de barro, rede de dormir|rede, jangada, orelhão, fusca, havaianas|chinelo, capivara, tucano, onça-pintada|onça, mico-leão-dourado|mico-leão, arara-azul|arara, boto-cor-de-rosa|boto, piranha, vitória-régia, coqueiro,
    Saci|Saci-Pererê, Curupira, Lobisomem, Mula sem cabeça, Iara, Bumba meu boi, Pelé, bandeira do Brasil, urna eletrônica|urna, Lençóis Maranhenses, Cataratas do Iguaçu, Amazônia, Maracanã, vira-lata caramelo|cachorro caramelo|caramelo, carro de som, calçadão de Copacabana|Copacabana`) },
];

export interface Word { text: string; answers: string[]; category: Category }
export const ALL_WORDS: Word[] = CATEGORIES.flatMap((category) => category.words.map((w) => {
  const answers = w.split('|').map((a) => a.trim());
  return { text: answers[0]!, answers, category };
}));

/** Written as { category: 'animals', answers: ['jacaré', 'crocodilo'] }; the first answer is the one on the phone. */
export const napkinDeck: Deck<Word> = {
  id: 'napkin-draw',
  starter: ALL_WORDS,
  min: 200,
  key: (w) => `${w.category.id}: ${w.text}`,
  read(x) {
    const category = isRecord(x) && CATEGORIES.find((c) => c.id === x.category);
    return category && isTexts(x.answers, 24) && x.answers.length ? { text: x.answers[0]!, answers: x.answers, category } : null;
  },
  write: (w) => ({ category: w.category.id, answers: w.answers }),
};
