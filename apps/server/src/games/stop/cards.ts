import { startsWithLetter, STOP_MAX_ANSWER, STOP_THEMES } from '@tv-party-games/shared';
import type { StopThemeId } from '@tv-party-games/shared';
import { isRecord, isTexts } from '../../content/deck.js';
import type { Deck } from '../../content/deck.js';

/** A theme, a letter, and words that fit. They never refuse an answer: they are suggestions, and they tell a slip from another word. */
export interface StopCardData { theme: StopThemeId; letter: string; words: string[] }

// Only letters that are fair for the theme. Names have many words on purpose: they are the ones that look most like each other.
const WORDS: Record<StopThemeId, string> = {
  names: `
    A: Ana, André, Amanda, Arthur, Alice, Antônio, Aline, Adriana, Adriano, Alexandre, Alessandra, Augusto, Anderson, Andréia, Aparecida, Alan, Alana, Aurora, Agatha, Ariel, Aluísio, Américo, Arlete, Angélica, Antonela
    B: Bruno, Bruna, Beatriz, Bernardo, Bianca, Benjamin, Bárbara, Benício, Breno, Brenda, Benedito, Betina, Bento, Berenice
    C: Carlos, Camila, Caio, Carolina, Clara, Cláudio, Cláudia, Cristina, Cecília, Cristiano, César, Carla, Caroline, Cíntia, Célia, Célio, Conceição, Catarina, Cauã, Clarice, Cássia, Cássio, Ciro, Cristiane
    D: Daniel, Daniela, Diego, Débora, Davi, Diana, Douglas, Denise, Danilo, Dalva, Dirceu, Domingos, Djalma, Dulce, Daiane, Dênis, Diogo, Dora
    E: Eduardo, Eduarda, Elaine, Eliane, Elisa, Enzo, Emanuel, Érica, Éric, Evandro, Ester, Eva, Edson, Elza, Emília, Emílio, Enrico, Esteban, Estela, Everton, Ezequiel, Edna, Elias, Eunice, Elisângela
    F: Fernando, Fernanda, Felipe, Fábio, Fabiana, Fabiano, Fabrício, Francisco, Flávia, Flávio, Fátima, Francisca, Frederico, Fabíola, Fausto, Filomena, Franciele
    G: Gabriel, Gabriela, Guilherme, Gustavo, Giovana, Geraldo, Gisele, Glória, Gilberto, Gilson, Gael, Graça, Gerson, Gilmar, Genivaldo, Gislaine, Giovani, Guiomar
    H: Heitor, Helena, Henrique, Hugo, Heloísa, Hélio, Humberto, Hilda, Hamilton, Heloá, Horácio, Hortência, Haroldo
    I: Isabela, Igor, Isabel, Isaac, Ítalo, Ivan, Ivone, Irene, Íris, Inês, Ingrid, Isadora, Ian, Iara, Isaías, Isis, Ivete, Israel, Ivo
    J: João, José, Júlia, Júlio, Juliana, Joana, Jorge, Jéssica, Joaquim, Janaína, Jonas, Josefa, Juliano, Jaqueline, Jair, Jonathan, Josué, Janete, Joice, Jefferson
    K: Kátia, Karina, Kelly, Kléber, Kevin, Karen, Kauã, Kelvin, Karla, Kaique
    L: Lucas, Luiz, Laura, Letícia, Larissa, Leonardo, Leandro, Luana, Luciana, Luciano, Lívia, Lorena, Luan, Lúcia, Luíza, Lara, Leila, Lorenzo, Lúcio, Lourdes, Lídia, Luciene, Lauro, Leandra, Lineu
    M: Maria, Marcos, Mário, Mariana, Marina, Matheus, Miguel, Márcia, Márcio, Marcelo, Marcela, Melissa, Murilo, Mônica, Maurício, Manuela, Marta, Milena, Mateo, Moisés, Mirela, Michele, Magali, Manuel, Mariane, Marlene, Michel
    N: Natália, Nicolas, Nicole, Nair, Nelson, Neusa, Noemi, Nathan, Neide, Nádia, Nina, Nilton, Nilson, Noah, Nívea, Norberto
    O: Otávio, Olívia, Oscar, Orlando, Osvaldo, Olga, Odete, Osmar, Omar, Otília, Oswaldina, Ondina, Olavo
    P: Pedro, Paulo, Paula, Patrícia, Priscila, Pietro, Pietra, Paloma, Pâmela, Poliana, Plínio, Pérola, Penélope, Paulina
    R: Rafael, Rafaela, Rodrigo, Renata, Renato, Ricardo, Roberto, Roberta, Raquel, Regina, Regiane, Rita, Rogério, Rosa, Rose, Rosana, Roseli, Ronaldo, Rui, Raul, Raimundo, Ruan, Rebeca, Reinaldo, Rosângela, Robson
    S: Sofia, Samuel, Sandra, Sandro, Sílvia, Sílvio, Simone, Sérgio, Sara, Sabrina, Sebastião, Sônia, Solange, Suzana, Silvana, Saulo, Stefany, Suelen, Santiago, Selma
    T: Tiago, Tatiana, Tatiane, Tereza, Tomás, Tânia, Taís, Teodoro, Talita, Tamires, Tadeu, Tales, Telma, Túlio
    U: Ulisses, Ubiratan, Úrsula, Ubaldo, Uriel, Umberto
    V: Vitor, Vitória, Vanessa, Valéria, Vinícius, Vera, Vicente, Viviane, Valentina, Valdir, Verônica, Vânia, Valmir, Vagner, Vivian, Valter
    W: Wagner, Wesley, William, Wellington, Wilson, Walter, Wanda, Washington, Wanderley
    Y: Yasmin, Yuri, Yara, Yago, Ygor, Yolanda, Yan`,
  animals: `
    A: Abelha, Águia, Anta, Aranha, Arara, Avestruz, Alce, Asno, Andorinha, Alpaca, Atum
    B: Baleia, Boi, Borboleta, Burro, Búfalo, Bode, Beija-flor, Barata, Bicho-preguiça, Bem-te-vi, Bagre, Besouro
    C: Cachorro, Cavalo, Cobra, Coelho, Camelo, Canguru, Capivara, Coruja, Cabra, Crocodilo, Caranguejo, Cisne, Castor, Camaleão, Codorna, Cupim, Cigarra, Camarão, Chimpanzé
    D: Dromedário, Dinossauro, Dálmata, Doninha, Dourado
    E: Elefante, Égua, Ema, Esquilo, Escorpião, Enguia, Estrela-do-mar, Espadarte
    F: Foca, Formiga, Flamingo, Falcão, Faisão, Furão, Frango
    G: Gato, Galinha, Girafa, Gorila, Golfinho, Galo, Gambá, Gafanhoto, Ganso, Gavião, Guepardo, Grilo, Garça, Gaivota, Guaxinim, Guará
    H: Hipopótamo, Hiena, Hamster, Harpia
    I: Iguana, Impala, Inseto, Iaque
    J: Jacaré, Jabuti, Jiboia, Javali, Jaguatirica, Joaninha, Jegue, Jararaca, Jumento, Jaguar
    L: Leão, Lobo, Lagarto, Lontra, Lhama, Lula, Lebre, Leopardo, Lagartixa, Lêmure, Lagosta, Libélula, Lesma, Lobo-guará
    M: Macaco, Morcego, Mosca, Mosquito, Minhoca, Mula, Mico-leão, Marreco, Mariposa, Mamute, Morsa, Marimbondo
    O: Onça, Ovelha, Orangotango, Ornitorrinco, Ostra, Ouriço, Orca
    P: Pato, Peixe, Porco, Papagaio, Pinguim, Panda, Pavão, Pombo, Pulga, Polvo, Preguiça, Peru, Pantera, Piranha, Pônei, Pardal, Pelicano, Pica-pau, Porco-espinho, Pernilongo, Puma
    Q: Quati, Quero-quero, Queixada
    R: Rato, Raposa, Rã, Rinoceronte, Rouxinol, Raia, Ratazana, Robalo, Rena
    S: Sapo, Siri, Sabiá, Sardinha, Salmão, Serpente, Sagui, Suricato, Sanguessuga, Sucuri, Saúva, Salamandra
    T: Tatu, Tigre, Tartaruga, Tubarão, Tucano, Touro, Tamanduá, Toupeira, Texugo, Traça, Tilápia, Taturana
    U: Urso, Urubu, Urutau, Urutu
    V: Vaca, Veado, Vespa, Vaga-lume, Víbora, Viúva-negra
    Z: Zebra, Zangão, Zebu`,
  places: `
    A: Argentina, Amazonas, Alemanha, Acre, Amapá, Aracaju, Austrália, Angola, Atenas, Alagoas, Áustria, Amsterdã, Anápolis, Araraquara, África do Sul
    B: Brasil, Bahia, Belém, Brasília, Belo Horizonte, Bolívia, Barcelona, Bélgica, Berlim, Blumenau, Boa Vista, Bauru, Buenos Aires, Búzios, Bulgária
    C: Curitiba, Ceará, Canadá, Chile, China, Cuba, Campinas, Cuiabá, Colômbia, Campo Grande, Cabo Frio, Caxias do Sul, Croácia, Camarões, Cairo, Costa Rica
    D: Dinamarca, Diadema, Dubai, Dublin, Distrito Federal, Dourados, Detroit, Dallas
    E: Espanha, Equador, Egito, Espírito Santo, Estados Unidos, Escócia, Etiópia, Estônia, Embu das Artes, Eslovênia, El Salvador
    F: França, Fortaleza, Florianópolis, Finlândia, Filipinas, Foz do Iguaçu, Florença, Feira de Santana, Frankfurt
    G: Goiás, Goiânia, Grécia, Guarulhos, Guarujá, Guatemala, Gramado, Gana, Genebra, Guiana, Garanhuns
    H: Holanda, Honduras, Haiti, Hungria, Hong Kong, Havana, Helsinque, Hortolândia
    I: Itália, Índia, Inglaterra, Israel, Irlanda, Ilhéus, Irã, Iraque, Itu, Islândia, Indonésia, Ipatinga, Itajaí, Istambul
    J: Japão, João Pessoa, Joinville, Jamaica, Jundiaí, Juiz de Fora, Jericoacoara, Jordânia, Jerusalém, Juazeiro
    L: Lisboa, Londres, Londrina, Líbano, Lima, Los Angeles, Luxemburgo, Limeira, Las Vegas, Lituânia, Letônia, Líbia
    M: México, Manaus, Maceió, Maranhão, Minas Gerais, Mato Grosso, Marrocos, Madri, Miami, Moçambique, Moscou, Milão, Maringá, Macapá, Mongólia, Montevidéu, Mogi das Cruzes
    N: Natal, Noruega, Nova York, Niterói, Nigéria, Nova Zelândia, Nicarágua, Nepal, Nova Iguaçu, Nápoles
    O: Olinda, Osasco, Ouro Preto, Omã, Orlando, Oslo, Oxford, Ourinhos, Ottawa
    P: Paraná, Portugal, Pernambuco, Paraíba, Pará, Porto Alegre, Paris, Peru, Paraguai, Piauí, Palmas, Panamá, Petrópolis, Polônia, Porto Seguro, Parati, Praga, Piracicaba, Porto Velho
    R: Rio de Janeiro, Recife, Rússia, Roraima, Rondônia, Roma, Ribeirão Preto, Romênia, Rio Grande do Sul, Rio Branco, Rio Grande do Norte, República Dominicana
    S: São Paulo, Salvador, Santa Catarina, Sergipe, Santos, Suíça, Suécia, Sorocaba, São Luís, Senegal, Santiago, Sydney, Seul, Sérvia, Santo André, Síria
    T: Tocantins, Teresina, Turquia, Tailândia, Tóquio, Toronto, Taubaté, Tunísia, Taiwan, Teresópolis, Tiradentes
    U: Uruguai, Ucrânia, Uberlândia, Uganda, Uberaba, Ubatuba, Uzbequistão
    V: Vitória, Venezuela, Veneza, Vietnã, Viena, Vila Velha, Varginha, Vaticano, Volta Redonda, Vinhedo`,
  foods: `
    A: Abacate, Abacaxi, Alface, Açaí, Arroz, Acerola, Alho, Abóbora, Amora, Ameixa, Agrião, Azeitona, Aipim, Aveia, Almôndega, Abobrinha
    B: Banana, Batata, Beterraba, Berinjela, Brócolis, Bolo, Bacon, Bife, Biscoito, Brigadeiro, Batata-doce, Beiju
    C: Cenoura, Caqui, Cebola, Couve, Chuchu, Carambola, Coco, Caju, Cereja, Chocolate, Coxinha, Cuscuz, Carne, Couve-flor, Coentro, Castanha, Canjica, Cupuaçu
    D: Damasco, Doce de leite, Dobradinha, Dendê, Donut
    E: Ervilha, Espinafre, Escarola, Empada, Esfirra, Estrogonofe, Espaguete, Empadão
    F: Feijão, Figo, Framboesa, Farinha, Farofa, Frango, Fubá, Feijoada, Fruta-do-conde, Fava
    G: Goiaba, Graviola, Gengibre, Grão-de-bico, Gelatina, Guaraná, Groselha, Granola, Gergelim
    I: Inhame, Iogurte, Ingá, Iscas de peixe
    J: Jaca, Jabuticaba, Jiló, Jambo, Jenipapo, Jambu, Jatobá
    L: Laranja, Limão, Lima, Lichia, Lentilha, Lasanha, Leite, Linguiça, Louro, Linhaça
    M: Maçã, Manga, Mamão, Morango, Melancia, Melão, Maracujá, Milho, Mandioca, Mexerica, Macarrão, Mel, Mandioquinha, Mortadela, Moqueca, Mirtilo, Maxixe, Manjericão
    N: Nabo, Nectarina, Nozes, Nhoque, Nêspera, Nata, Nachos
    O: Ovo, Orégano, Omelete, Ostra, Ora-pro-nóbis
    P: Pera, Pêssego, Pepino, Pimentão, Pitanga, Pão, Pitaya, Pinha, Pizza, Presunto, Palmito, Pequi, Pipoca, Pamonha, Panqueca, Paçoca, Polenta, Pimenta, Peixe
    Q: Quiabo, Queijo, Quinoa, Quibe, Quindim, Quiche
    R: Repolho, Rabanete, Rúcula, Romã, Rapadura, Requeijão, Risoto, Ricota, Rabada
    S: Soja, Salsinha, Siriguela, Salada, Sorvete, Salsicha, Sopa, Sardinha, Sagu, Salame, Strudel
    T: Tomate, Tangerina, Tâmara, Tamarindo, Trigo, Tapioca, Torta, Taioba, Torresmo, Tofu
    U: Uva, Umbu, Uva-passa, Uvaia, Urucum
    V: Vagem, Vatapá, Vinagre, Vitamina, Virado à paulista`,
  objects: `
    A: Anel, Abajur, Agulha, Almofada, Alicate, Apito, Armário, Aspirador, Abridor, Avental, Apontador, Antena
    B: Bola, Bolsa, Balde, Borracha, Bacia, Brinco, Bandeja, Boné, Bateria, Boneca, Bota, Baú, Bengala, Berço, Binóculo, Bule
    C: Cadeira, Caneta, Copo, Colher, Caderno, Cama, Caixa, Celular, Controle remoto, Chave, Computador, Cinto, Cortina, Chinelo, Caneca, Carteira, Colar, Cobertor, Cofre, Chapéu
    D: Dado, Dedal, Dicionário, Disco, Despertador, Dominó, Desodorante, Diamante
    E: Escova, Espelho, Estojo, Escada, Espada, Esponja, Extintor, Envelope, Enxada, Espremedor, Estante, Escumadeira
    F: Faca, Fogão, Fósforo, Ferro de passar, Fone de ouvido, Frigideira, Funil, Fita, Flauta, Furadeira, Fechadura, Foice
    G: Garrafa, Garfo, Geladeira, Guarda-chuva, Gaveta, Gravata, Grampeador, Giz, Guitarra, Guardanapo, Gaiola, Gancho, Globo
    H: Harpa, Hélice, Halter, Hidratante, Headset
    I: Isqueiro, Impressora, Ímã, Ioiô, Isopor, Interruptor, Incenso, Irrigador
    J: Jarra, Jaqueta, Joia, Jornal, Janela, Joystick, Jogo americano, Jaleco
    L: Lápis, Lâmpada, Livro, Lanterna, Luva, Lixeira, Lençol, Lupa, Liquidificador, Lousa, Luminária, Luneta, Lixa
    M: Mesa, Martelo, Mochila, Mala, Microfone, Micro-ondas, Mouse, Moeda, Mapa, Máquina de lavar, Meia, Mangueira, Marmita, Maçaneta, Medalha
    N: Notebook, Navalha, Novelo, Nécessaire, Nota fiscal, Ninho
    O: Óculos, Osso, Ombreira, Oratório
    P: Panela, Prato, Pente, Papel, Parafuso, Pilha, Pneu, Porta, Piano, Pincel, Perfume, Pá, Pandeiro, Pulseira, Prego, Peneira, Pinça, Poltrona, Pregador
    Q: Quadro, Quebra-cabeça, Quebra-nozes, Quimono, Queijeira
    R: Relógio, Rádio, Régua, Rede, Ralador, Raquete, Roteador, Rolha, Rodo, Remo, Rolo, Retrovisor
    S: Sofá, Sapato, Sacola, Sabonete, Serrote, Sino, Saca-rolhas, Secador, Skate, Shampoo, Saleiro, Sanfona
    T: Tesoura, Televisão, Toalha, Tapete, Telefone, Tambor, Travesseiro, Taça, Tijolo, Torneira, Tênis, Tigela, Teclado, Termômetro, Trena, Tinta
    U: Urna, Umidificador, Uniforme, Ukulele
    V: Vassoura, Vela, Ventilador, Vaso, Violão, Varal, Violino, Véu, Vara de pescar, Viseira
    X: Xícara, Xilofone, Xale, Xampu`,
  colors: `
    A: Amarelo, Azul, Anil, Âmbar, Ametista, Azul-marinho, Areia, Abóbora
    B: Branco, Bege, Bordô, Bronze
    C: Cinza, Caramelo, Ciano, Creme, Cobre, Coral, Carmim, Chumbo, Cáqui, Cereja, Cor-de-rosa
    E: Esmeralda, Escarlate, Ébano, Esverdeado
    F: Fúcsia, Ferrugem, Framboesa, Flamingo
    G: Grená, Grafite, Gelo, Gema
    L: Laranja, Lilás, Lavanda, Limão, Lima
    M: Marrom, Magenta, Mostarda, Marfim, Mel, Malva, Marsala, Musgo
    N: Nude, Neve, Negro, Neon
    O: Ouro, Oliva, Ocre, Orquídea
    P: Preto, Prata, Púrpura, Pêssego, Pink, Palha, Petróleo
    R: Rosa, Roxo, Rubi, Rosa-choque
    S: Salmão, Sépia, Safira, Sangue
    T: Turquesa, Terracota, Tijolo, Telha
    V: Verde, Vermelho, Vinho, Violeta, Verde-limão, Verde-água`,
  jobs: `
    A: Advogado, Arquiteto, Ator, Atriz, Atleta, Astronauta, Açougueiro, Agricultor, Analista, Artesão, Assistente social, Auditor
    B: Bombeiro, Barbeiro, Bancário, Biólogo, Bailarino, Babá, Bibliotecário, Borracheiro, Barista, Barman, Bispo
    C: Cozinheiro, Cabeleireiro, Carpinteiro, Cantor, Contador, Costureiro, Chaveiro, Cientista, Coveiro, Carteiro, Caminhoneiro, Confeiteiro, Corretor, Cirurgião, Caixa, Cobrador
    D: Dentista, Diretor, Delegado, Designer, Desenhista, Diarista, Detetive, Dançarino, Diplomata, Dermatologista, Doceiro, Dublador
    E: Engenheiro, Enfermeiro, Eletricista, Escritor, Economista, Encanador, Estilista, Empresário, Entregador, Escultor, Esteticista
    F: Farmacêutico, Fotógrafo, Fisioterapeuta, Fonoaudiólogo, Feirante, Faxineiro, Frentista, Físico, Florista, Fazendeiro, Filósofo, Ferreiro
    G: Garçom, Gerente, Geógrafo, Gari, Geólogo, Ginecologista, Guarda, Goleiro, Garimpeiro, Guia turístico
    H: Historiador, Humorista, Hoteleiro, Hacker
    I: Influenciador, Instrutor, Intérprete, Inspetor, Ilustrador, Investigador
    J: Jornalista, Juiz, Jardineiro, Jogador de futebol, Joalheiro, Jóquei
    L: Locutor, Lixeiro, Lutador, Leiteiro, Lavador de carros, Lavadeira, Leiloeiro
    M: Médico, Motorista, Mecânico, Músico, Manicure, Marceneiro, Marinheiro, Maquiador, Massagista, Mágico, Modelo, Matemático, Motoboy, Maestro, Mergulhador
    N: Nutricionista, Nadador, Narrador, Neurologista, Notário, Navegador
    O: Oftalmologista, Ortopedista, Operador, Ourives, Oculista, Obstetra
    P: Professor, Policial, Pedreiro, Piloto, Padeiro, Pintor, Psicólogo, Programador, Pescador, Porteiro, Pediatra, Publicitário, Palhaço, Padre, Pastor, Prefeito, Presidente, Produtor
    Q: Químico, Quitandeiro, Quiroprático, Quadrinista
    R: Recepcionista, Repórter, Radialista, Relojoeiro, Roteirista, Restaurador, Radiologista
    S: Secretário, Segurança, Sapateiro, Soldado, Serralheiro, Sociólogo, Salva-vidas, Soldador, Sommelier, Sorveteiro, Senador
    T: Taxista, Tradutor, Técnico, Torneiro mecânico, Tatuador, Tosador, Treinador, Telefonista, Tesoureiro
    U: Urologista, Urbanista, Ufólogo, Usineiro
    V: Vendedor, Veterinário, Vigilante, Vereador, Vaqueiro, Vidraceiro, Vigia, Violinista
    Z: Zelador, Zootecnista, Zagueiro, Zoólogo`,
  transport: `
    A: Avião, Ambulância, Asa-delta, Aeroplano, Automóvel
    B: Bicicleta, Barco, Balsa, Bonde, Balão, Bugue, Barca, Biplano, Bote
    C: Carro, Caminhão, Caminhonete, Canoa, Carroça, Carruagem, Charrete, Cavalo, Camelo, Caiaque, Carreta, Cruzeiro, Catamarã, Caravela, Cadeira de rodas
    D: Dirigível, Drone, Diligência, Dromedário
    E: Escuna, Elevador, Esqui, Escada rolante, Empilhadeira, Espaçonave, Elefante
    F: Foguete, Ferrovia, Fusca, Furgão, Ferryboat, Ferry
    H: Helicóptero, Hidroavião, Hoverboard, Hatch
    J: Jet ski, Jangada, Jato, Jipe, Jegue, Jumento, Jatinho
    L: Lancha, Limusine, Locomotiva, Lotação, Litorina
    M: Moto, Metrô, Monociclo, Micro-ônibus, Minivan, Mula, Mototáxi, Monotrilho
    N: Navio, Nave espacial, Nau
    O: Ônibus, Ônibus espacial, Ônibus escolar
    P: Patinete, Patins, Planador, Paraquedas, Parapente, Pedalinho, Picape, Pônei, Pau de arara, Paraglider
    S: Submarino, Skate, Scooter, Segway, Saveiro
    T: Trem, Táxi, Trator, Teleférico, Triciclo, Trólebus, Trenó, Tanque, Trem-bala, Transatlântico, Tuk-tuk
    U: Uber, Ultraleve, Utilitário
    V: Van, Veleiro, Velotrol, VLT, Vagão`,
  sports: `
    A: Atletismo, Atlético Mineiro, Automobilismo, Arsenal, América Mineiro, Avaí, Arco e flecha, Ajax, Athletico Paranaense, Alpinismo
    B: Basquete, Boxe, Botafogo, Beisebol, Barcelona, Bahia, Boca Juniors, Badminton, Boliche, Bayern de Munique, Bilhar, Bragantino, Benfica
    C: Corinthians, Cruzeiro, Capoeira, Ciclismo, Corrida, Chelsea, Coritiba, Canoagem, Ceará, Chapecoense, Críquete, Chicago Bulls, Curling
    E: Esgrima, Esqui, Escalada, Equitação, Espanyol, Estudiantes
    F: Futebol, Flamengo, Fluminense, Futsal, Fórmula 1, Fortaleza, Futevôlei, Frescobol, Figueirense, Futebol americano
    G: Ginástica, Golfe, Grêmio, Goiás, Guarani, Ginástica olímpica
    H: Handebol, Hipismo, Hóquei, Halterofilismo
    I: Internacional, Inter de Milão, Independiente, Ituano, Inter de Limeira
    J: Judô, Juventus, Jiu-jitsu, Juventude, Joinville, Jogo da velha
    K: Karatê, Kitesurf, Kung fu, Kart, Kickboxing
    L: Luta livre, Levantamento de peso, Liverpool, Los Angeles Lakers, Lazio, Lançamento de dardo
    M: Musculação, Manchester United, Maratona, Muay thai, Mergulho, Mirassol, Milan, Motocross, Manchester City, Mountain bike, MMA
    N: Natação, Náutico, Nado sincronizado, Napoli, Newcastle
    P: Palmeiras, Polo aquático, Ponte Preta, Paraná Clube, Paris Saint-Germain, Paysandu, Pingue-pongue, Paraquedismo, Pesca, Porto, Pilates, Patinação
    R: Rugby, Real Madrid, Remo, River Plate, Rapel, Roma, Rally, Racing
    S: São Paulo, Santos, Surfe, Skate, Sport, Santa Cruz, Sumô, Sinuca, Salto em altura, Snowboard, São Caetano, Stock car
    T: Tênis, Tênis de mesa, Taekwondo, Triatlo, Tiro ao alvo, Tiro com arco, Tottenham, Truco
    V: Vôlei, Vasco, Vitória, Vôlei de praia, Vela, Vila Nova, Valencia, Vale-tudo
    X: Xadrez, XV de Piracicaba, XV de Jaú`,
  screen: `
    A: Avatar, Aladdin, A Grande Família, Avenida Brasil, As Panteras, A Bela e a Fera, Aquaman, Anaconda, Auto da Compadecida, Alien, A Fazenda, Arquivo X, Annabelle
    B: Batman, Breaking Bad, Bob Esponja, Barbie, Branca de Neve, Bambi, Ben 10, Big Brother Brasil, Bacurau, Black Mirror, Bridgerton, Backyardigans
    C: Cidade de Deus, Carros, Cinderela, Chaves, Castelo Rá-Tim-Bum, Central do Brasil, Coringa, Chiquititas, Carrossel, Caverna do Dragão, Chucky, Capitão América, Cavaleiros do Zodíaco, Casa de Papel, Clube da Luta
    D: Dragon Ball, Divertida Mente, Doutor Estranho, Deadpool, Dumbo, Digimon, Dexter, Dark, Dora Aventureira, Duna, Drácula, Dirty Dancing, De Volta para o Futuro
    E: E.T., Encanto, Esqueceram de Mim, Elite, Enrolados, Esposa de Mentirinha, Euphoria, E o Vento Levou, Elementos
    F: Frozen, Friends, Forrest Gump, Família Dinossauro, Frajola, Flash, Fragmentado, Futurama, Fullmetal Alchemist, Fina Estampa
    G: Game of Thrones, Gladiador, Godzilla, Gravidade, Garfield, Grey's Anatomy, Gente Grande, Guerra nas Estrelas, Ghost, Guardiões da Galáxia, Glee, Gossip Girl
    H: Harry Potter, Homem-Aranha, Homem de Ferro, Hulk, House, Hércules, Hora de Aventura, How I Met Your Mother, Hannah Montana
    I: It: a Coisa, Indiana Jones, Interestelar, Irmão do Jorel, iCarly, Invocação do Mal, Irmão Urso, Ilha do Medo
    J: Jurassic Park, Jogos Vorazes, John Wick, Jumanji, Jogos Mortais, Jaspion, Jovens Titãs, Jogador Número 1
    L: Lost, Lilo e Stitch, La La Land, Looney Tunes, Lua de Cristal, Logan, Loki, Lúcifer
    M: Matrix, Moana, Mulan, Madagascar, Minions, Malhação, Mulher-Maravilha, Meu Malvado Favorito, Mad Max, Modern Family, Mickey, Monstros S.A., Mamonas Assassinas, Missão Impossível
    N: Naruto, Narcos, Nemo, Nosso Lar, Noviça Rebelde, Nárnia, Need for Speed, Nada de Novo no Front
    O: O Rei Leão, O Senhor dos Anéis, Os Simpsons, O Poderoso Chefão, One Piece, Os Vingadores, O Exorcista, Os Incríveis, O Máskara, O Clone, Os Croods, O Pequeno Príncipe, Orgulho e Preconceito
    P: Pantera Negra, Peter Pan, Pica-Pau, Pokémon, Peppa Pig, Procurando Nemo, Pânico, Piratas do Caribe, Pinóquio, Prison Break, Pantanal, Peaky Blinders, Parasita, Psicose, Pets
    R: Rocky, Round 6, Ratatouille, Rambo, Rio, Rick and Morty, Robocop, Riverdale, Rei Arthur, Resident Evil, Rebelde
    S: Shrek, Star Wars, Super-Homem, Stranger Things, Supernatural, Scooby-Doo, Sítio do Picapau Amarelo, Se Eu Fosse Você, Smurfs, Sex and the City, Senna, Sonic, Sherlock
    T: Titanic, Toy Story, Tropa de Elite, Tom e Jerry, Thor, Top Gun, Transformers, Tubarão, Tarzan, The Walking Dead, Teletubbies, Turma da Mônica, The Office, Todo Mundo em Pânico, Tieta
    U: Up: Altas Aventuras, Um Sonho de Liberdade, Uma Linda Mulher, Um Maluco no Pedaço, Uma Noite no Museu, Um Príncipe em Nova York
    V: Velozes e Furiosos, Vingadores, Vikings, Vale Tudo, Vai Que Cola, V de Vingança, Venom, Valente, Vis a Vis
    W: Wall-E, Wandinha, WandaVision, Westworld, Wolverine, Whiplash
    X: X-Men, Xena, Xuxa e os Duendes, Xou da Xuxa
    Z: Zootopia, Zorro, Zumbilândia, Zodíaco, Zoboomafoo`,
  music: `
    A: Anitta, Adele, Alcione, Aquarela, ABBA, AC/DC, Alceu Valença, Aerosmith, Arctic Monkeys, Alok, Ana Carolina, Asa Branca, Ariana Grande, As Meninas, Araketu
    B: Beatles, Beyoncé, Bob Marley, Britney Spears, Belo, Barões da Pisadinha, Bruno Mars, Bruno e Marrone, Billie Eilish, Bon Jovi, Bruno e Barretto, Black Eyed Peas, Banda Eva, BTS, Brasileirinho
    C: Caetano Veloso, Chico Buarque, Coldplay, Cazuza, Claudia Leitte, Cássia Eller, Charlie Brown Jr., Capital Inicial, Chitãozinho e Xororó, Calypso, Cartola, Criolo, Céline Dion, CPM 22, Creedence, Construção
    D: Djavan, Daniela Mercury, David Bowie, Drake, Dua Lipa, Daniel, Despacito, Detonautas, Dire Straits, Deep Purple, Dominguinhos, Dilsinho
    E: Elis Regina, Elvis Presley, Emicida, Ed Sheeran, Eminem, Engenheiros do Hawaii, Exaltasamba, Evidências, Elton John, Eric Clapton, Erasmo Carlos, Eduardo Costa, É o Tchan
    F: Freddie Mercury, Fábio Jr., Fagner, Foo Fighters, Fundo de Quintal, Fresno, Falamansa, Frank Sinatra, Ferrugem, Fergie
    G: Gilberto Gil, Gusttavo Lima, Guns N' Roses, Gal Costa, Garota de Ipanema, Green Day, Gorillaz, Gonzaguinha, Gloria Groove, George Michael, Genesis, Grupo Revelação
    H: Henrique e Juliano, Hungria, Harry Styles, Hugo e Guilherme, Halo, Hermeto Pascoal, Hotel California, Hey Jude
    I: Ivete Sangalo, Iza, Iron Maiden, Imagine Dragons, Ivan Lins, Ira!, Imagine, Imagina Samba
    J: Jorge Ben Jor, Justin Bieber, João Gomes, Jorge e Mateus, Jota Quest, Jão, Jennifer Lopez, Jorge Aragão, John Lennon, Jorge Vercillo, João Gilberto, Joelma, Jackson do Pandeiro
    K: Katy Perry, Kiss, Kid Abelha, Kendrick Lamar, Karol Conká, Kanye West, Kelly Key, Kevinho
    L: Legião Urbana, Luan Santana, Lulu Santos, Lady Gaga, Leonardo, Linkin Park, Los Hermanos, Luiz Gonzaga, Led Zeppelin, Ludmilla, Léo Santana, Lana Del Rey, Leandro e Leonardo, Lenine
    M: Marisa Monte, Marília Mendonça, Michael Jackson, Metallica, Madonna, Maroon 5, Mamonas Assassinas, Milton Nascimento, Maria Bethânia, Martinho da Vila, Manu Chao, Miley Cyrus, Maiara e Maraisa, Matuê, Mariah Carey
    N: Nirvana, Naiara Azevedo, Natiruts, Ney Matogrosso, Nando Reis, NX Zero, Nattan, Nickelback, Negritude Junior, Nelson Gonçalves, Novos Baianos
    O: O Rappa, Os Paralamas do Sucesso, Oasis, Olodum, Os Mutantes, One Direction, O Terno, Oswaldo Montenegro, Orochi, Olivia Rodrigo
    P: Pabllo Vittar, Paralamas do Sucesso, Pink Floyd, Pitty, Péricles, Projota, Paul McCartney, Paula Fernandes, Pais e Filhos, Pearl Jam, Pixote, Pato Fu, Post Malone, Pablo
    Q: Queen, Quim Barreiros, Quarteto em Cy, Que País É Este, Quem de Nós Dois
    R: Roberto Carlos, Rita Lee, Raul Seixas, Racionais MC's, Rihanna, Raimundos, Raça Negra, Red Hot Chili Peppers, Rolling Stones, Renato Russo, Radiohead, Roupa Nova, RPM, Ramones, Rosalía
    S: Sandy e Junior, Skank, Seu Jorge, Shakira, Sorriso Maroto, Sepultura, Simone, Simone e Simaria, Selena Gomez, Só Pra Contrariar, Sérgio Reis, Sampa Crew, Scorpions, Stevie Wonder, System of a Down
    T: Tim Maia, Titãs, Thiaguinho, Tom Jobim, Tribalistas, Taylor Swift, Toquinho, Turma do Pagode, The Weeknd, Tina Turner, Trem-Bala, Tihuana, Trem das Onze
    U: U2, Ultraje a Rigor, Usher, Um Certo Alguém, UB40
    V: Vinicius de Moraes, Victor e Leo, Vanessa da Mata, Vitor Kley, Vitão, Velha Infância, Village People, Van Halen
    W: Wesley Safadão, Wando, Whitney Houston, Wanessa Camargo, Wilson Simonal, Wham
    X: Xuxa, Xand Avião, Xamã, XXXTentacion
    Z: Zeca Pagodinho, Zezé Di Camargo e Luciano, Zé Ramalho, Zeca Baleiro, Zé Neto e Cristiano, ZZ Top, Zé Vaqueiro, Zizi Possi`,
  cars: `
    A: Astra, Audi, Argo, Amarok, Agile, Alfa Romeo, Accord, Aston Martin, Azera
    B: BMW, Brasília, Bentley, Brava, Belina, Bronco, Bugatti, BYD
    C: Corolla, Civic, Celta, Corsa, Chevrolet, Creta, Cruze, Camaro, Chevette, Citroën, City, Cobalt, Compass, Clio, Captiva, Caravan, Cronos, Cayenne
    D: Duster, Doblò, Dodge, Del Rey, Dolphin, Discovery, Dodge Ram
    E: EcoSport, Escort, Etios, Elba, Equinox, Eclipse Cross, Explorer
    F: Fiat, Ford, Fusca, Fiesta, Focus, Ferrari, Fox, Fit, Fusion, Fiorino, Fastback, Frontier
    G: Gol, Golf, Gurgel, Grand Siena, GWM, Grand Cherokee
    H: Honda, Hyundai, HB20, Hilux, HR-V, Haval, Hummer, Hoggar
    I: Idea, i30, ix35, Ipanema, Impala, Ioniq
    J: Jetta, Jeep, Jaguar, JAC, Jimny, Journey
    K: Kombi, Ka, Kwid, Kia, Kicks, Kadett, Kangoo
    L: Logan, Lamborghini, Land Rover, Lexus, Linea, Livina, Lancer, Lada, L200
    M: Mercedes, Monza, Mustang, Mitsubishi, Marea, Montana, Mobi, Meriva, Maverick, March, Mini Cooper, Maserati, McLaren
    N: Nissan, Nivus, New Beetle, Niva
    O: Onix, Opala, Omega, Opel, Oggi, Outlander
    P: Palio, Peugeot, Polo, Porsche, Prisma, Pajero, Parati, Pulse, Punto, Passat, Picasso, Puma
    R: Renault, Ranger, Renegade, Range Rover, Rolls-Royce, Rural, Royale, RAV4
    S: Siena, Sandero, Saveiro, Santana, Strada, S10, Spin, Subaru, Sonata, Suzuki, Stilo, Scénic, Sentra, SpaceFox, Sportage
    T: Toyota, Tucson, Tiguan, Tracker, T-Cross, Toro, Tesla, Tempra, Troller, Tipo, Trailblazer, Taos
    U: Uno, Up, Uno Mille, Urus
    V: Volkswagen, Voyage, Volvo, Virtus, Vectra, Versa, Veloster, Variant, Verona, Veraneio
    X: XC60, Xsara, Xsara Picasso, X1
    Z: Zafira, Zoe, Zeekr`,
};

export const CARDS: readonly StopCardData[] = STOP_THEMES.flatMap(({ id }) => WORDS[id].trim().split('\n').map((line) => {
  const [letter, words] = line.trim().split(/: (.*)/) as [string, string];
  return { theme: id, letter, words: words.split(', ') };
}));

export const cardsDeck: Deck<StopCardData> = {
  id: 'stop',
  starter: CARDS,
  min: 48, // twice the longest match
  key: (c) => `${c.theme}:${c.letter}`,
  read(data) {
    if (!isRecord(data) || typeof data['letter'] !== 'string' || !/^[A-Z]$/.test(data['letter'])) return null;
    const theme = STOP_THEMES.find((t) => t.id === data['theme'])?.id, { letter, words } = data;
    if (!theme || !isTexts(words, STOP_MAX_ANSWER) || words.length < 3 || words.length > 60 || !words.every((w) => startsWithLetter(w, letter, theme))) return null;
    return { theme, letter, words };
  },
};
