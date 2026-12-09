# Agenda Pixel

Widget de mesa que mostra a agenda do Outlook com uma cena em pixel art animada em cima.

- **Hoje:** a reunião em andamento (com barra de quanto falta), a próxima, e a lista do dia com a
  linha do "agora" andando.
- **Menos de 1h:** contagem regressiva `mm:ss` com barra enchendo.
- **Nada mais hoje:** a próxima reunião com o dia ("amanhã · 09:00", "seg 07/12 · 14:00").
- **Próximos dias:** ao lado de "Hoje", a aba "Próximos dias" lista tudo o que vem pela frente
  nas duas semanas que o widget lê, agrupado por dia (com horário, duração e eventos de dia
  inteiro). Dia útil sem nada aparece como "livre"; fim de semana vazio fica de fora. A aba
  escolhida fica lembrada, e num dia sem reuniões a lista de hoje tem um atalho para ela.
- **5 min antes:** a cena faz um aceno discreto e o app pede atenção na barra de tarefas: o ícone
  fica destacado (o Windows mantém até a janela ser ativada) e ganha um selo vermelho, que sai
  quando você clica na janela ou quando a reunião começa. Sem som e sem contorno piscando.
- **"Já acabou":** a reunião em andamento tem um botão para encerrá-la antes da hora (na pílula,
  o ✓ verde que aparece com o mouse em cima). Vale só no widget, o Outlook não muda: ela passa a
  terminar naquele minuto e o widget já mostra a próxima. Por 10 s aparece "desfazer"; depois,
  na lista de hoje, ela fica como "encerrada ↺", e um clique reabre. A marcação fica guardada
  por 3 dias, para sobreviver a um reinício do app.
- **Fixar por cima de tudo** (alfinete) ou comportamento normal de janela.
- **Modo compacto:** pílula pequena com a mini-animação, a próxima reunião e a contagem. Com o
  mouse em cima, ela mostra o evento seguinte ao exibido (a contagem não muda). No "Dia livre",
  em que a próxima reunião aparece só na legenda, o mouse em cima traz ela mesma para o destaque.
- **Bandeja:** mostrar/esconder, fixar, compacto, escolher a cena, atualizar, iniciar com o
  Windows, sair. Fechar a janela só esconde; o app continua na bandeja.
- **Menu Iniciar:** o `.exe` cria (e mantém apontando para ele mesmo) o atalho "Agenda Pixel" no
  Menu Iniciar. Para deixar fixo no Iniciar: botão direito no atalho → "Fixar em Iniciar".

## Cenas

O botão de quadrinho no topo (ou "Cena" na bandeja) abre o seletor, com a mini-animação de cada
cena:

- **uma cena escolhida** fica até você trocar (as variações internas, como paleta e posições,
  ainda mudam de um dia para o outro);
- **Aleatória** sorteia uma cena por dia: a data é a semente, então o mesmo dia mostra sempre a
  mesma cena (inclusive se o app reiniciar), nunca repete a de ontem, e a meia-noite troca com um
  dissolve. "Sortear outra para hoje" troca só até o fim do dia.

A escolha fica em `%APPDATA%\Agenda Pixel\settings.json` (`"cena"`). O céu segue a hora real
(amanhecer, dia, pôr do sol, noite com estrelas e estrela cadente), e o resto da cena é tingido
junto.

| Cena | O que varia por dia | O que acontece | Alerta de 5 min |
|---|---|---|---|
| **Paisagem** | bioma (campo florido, floresta, beira de lago), montanhas, lado da árvore, bichos | coelhos, raposa perseguindo coelho, ouriço, patos no lago, pássaros, borboletas de dia, vaga-lumes à noite | passarinho com a faixa "5 min" |
| **Xadrez** | acabamento (madeira, mármore, jade), cores das peças, ordem das partidas | tabuleiro isométrico numa ilha flutuante repetindo partidas históricas até o mate; peça capturada cai nas nuvens; lanternas acesas à noite | relógio de xadrez âmbar com a bandeirinha |
| **Quarto lo-fi** | parede, chuva ou céu limpo, gato, planta, luminária | chuva escorrendo no vidro, cidade lá fora, gato respirando no parapeito, toca-discos girando, caneca fumegando, luminária quente à noite | o gato acorda e aparece um post-it "5 min" |
| **Cabana na neve** | lado da cabana, aurora, boneco de neve, neve e vento, raposa ou cervo | fumaça da chaminé, neve em 3 camadas, janelas tremulando como lareira, aurora boreal à noite | a bandeirinha da caixa de correio sobe e um pisco pousa nela |
| **Cerejeiras** | cor das flores, ponte vermelha ou de madeira, vento, carpas, pagode | pétalas caindo e pousando no lago, carpas nadando, reflexo, lanterna de pedra e vaga-lumes à noite | um barquinho de papel "5 min" desliza no lago |
| **Fundo do mar** | corais, rochas, cardumes, baú ou ruína, tartaruga ou manta | raios de luz, bolhas, kelp, peixes-palhaço na anêmona, água-viva, bioluminescência à noite | a ostra abre e bolhas sobem formando "5 min" |
| **Acampamento** | barraca, lago ao fundo, fase da lua, coruja, varal de luzinhas | fogueira com fagulhas, via láctea, coruja piscando, vaga-lumes, lona acesa por dentro | a chaleira ferve |
| **Janela do trem** | paisagem (campos, litoral, montanhas nevadas), madeira, estofado, mesa | paisagem em parallax, postes e fios, vila, ponte, túnel, vagão balançando no ritmo dos trilhos | letreiro de bordo "5 min" |
| **Cidade na chuva** | paleta do neon, letreiros, fachadas, chuva | janelas acendendo, neon, carros e pedestres de guarda-chuva, asfalto molhado refletindo tudo | o painel de LED troca a hora por "5 min" |
| **Praia** | guarda-sol, barco, coqueiros, maré, castelinho ou bola | ondas quebrando e espuma na areia, veleiro, gaivotas, caranguejo, farol à noite | uma garrafa chega com um bilhete "5 min" |

Algumas cenas aceitam chaves de teste em `--bioma=` (ex.: `--cena=trem --bioma=litoral,tunel`,
`--cena=acampamento --bioma=lago,cheia`, `--cena=fundo-do-mar --bioma=tartaruga`); veja o início
de cada arquivo em `renderer/scene/templates/`.

Partidas (todas validadas no `chess.js` e terminando em mate): Ópera (Morphy, 1858), Imortal
(Anderssen, 1851), Sempre-Viva (Anderssen, 1852), Réti × Tartakower (1910), Jogo do Século
(Byrne × Fischer, 1956), mate de Legal (1750).

Toda a arte é gerada por código (sprites em mapa de caracteres e pintura procedural). Não há
arquivo de imagem além do ícone, que também é gerado (`npm run gerar-icone`).

## De onde vem a agenda

`outlook/agenda.ps1` lê o calendário padrão do **Outlook clássico** por COM (o novo Outlook não
tem COM) e fica em loop, uma leitura por minuto. Se o Outlook estiver fechado, ele sobe escondido
e sincroniza com o Exchange; na primeira vez isso pode levar alguns minutos. Nada sai da máquina.

- Janela lida: de hoje 00:00 a hoje + 14 dias, com recorrências expandidas.
- Fora: reuniões canceladas e recusadas. "Talvez" aparece com a marca TALVEZ.
- Não lê corpo nem participantes (são os campos que disparam o aviso de segurança do Outlook).
- Desliga os avisos do Outlook **clássico** (janela de lembretes, alerta de e-mail novo e as
  notificações dele no Windows): aberto escondido, ele abria o lembrete por cima da tela junto com
  o aviso do widget. O novo Outlook, a web e o celular não mudam. Os três valores estão no topo do
  `agenda.ps1`; para voltar, pôr 1 neles (e tirar a chamada `Disable-AvisosDoOutlook`).

Teste do script sozinho:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File outlook\agenda.ps1
```

## Rodar

```powershell
npm install
npm start            # usa scripts/iniciar.mjs (tira o ELECTRON_RUN_AS_NODE que o VS Code deixa no ambiente)
npm run empacotar    # gera empacotado\AgendaPixel-win32-x64\AgendaPixel.exe
```

O `.exe` liga "Iniciar com o Windows" na primeira execução (desliga pela bandeja). As
preferências (fixado, compacto, posição de cada modo) ficam em `%APPDATA%\Agenda Pixel\settings.json`.

## Flags de depuração

| Flag | Para quê |
|---|---|
| `--demo[=agora\|perto\|alerta\|longe\|livre\|folga\|vazio\|erro]` | agenda falsa, sem Outlook (`alerta`: reunião daqui a 5 min; `folga`: nada hoje, reuniões nos dias seguintes) |
| `--proximos` | abre na aba "Próximos dias" (sem gravar a escolha) |
| `--hora=19.5` | força a hora do céu |
| `--data=2026-12-25` | simula outro dia no sorteio |
| `--cena=xadrez\|paisagem`, `--bioma=lago`, `--partida=opera` | força cena, bioma, primeira partida |
| `--acelerar=10` | roda a cena 10x mais rápido |
| `--fps=15` | muda o ritmo da cena (padrão 20) |
| `--compacto`, `--fixado` | abre no modo compacto / fixado por cima |
| `--screenshot=arquivo.png --espera=3000` | renderiza fora da tela, salva a imagem e sai |
| `--teste-janela` | abre, fixa, compacta, volta, desafixa e registra cada etapa |
| `--isolado` | roda ao lado do app instalado, com preferências à parte e sem gravá-las |
| `--perfil=nome` | pasta de dados própria para a captura (várias capturas ao mesmo tempo) |
| `--seletor` | abre já com o seletor de cenas aberto |
| `--hover` | a pílula já mostra o evento seguinte, como com o mouse em cima |
| `--encerrar` | clica sozinho em "já acabou" na reunião em andamento assim que a agenda chega |

## Desempenho

Medido com a janela visível: de 0,4% a 0,7% da CPU da máquina (14 núcleos), ou 5–10% de um
núcleo; o máximo é o xadrez à noite. O que segura o custo:

- a cena roda a 20 fps por um timer, que pede um quadro por vez; com a janela escondida ou
  encoberta o Chromium não desenha e o laço para;
- o quadro é montado fora da tela e só vai para a janela quando algum pixel muda (entre um lance
  e outro do xadrez quase nada se move);
- nada de animação CSS infinita: as piscadas trocam uma classe uma vez por segundo. Animação
  infinita deixava o compositor redesenhando a janela a 60 Hz;
- o painel só reescreve texto que mudou.

```powershell
npm run validar-partidas   # cada PGN legal até o fim e terminando em mate
npm run sorteio            # cena sorteada nos próximos 30 dias
```

## Estrutura

```
main.js                 janela, fixar, compacto, bandeja, autostart, leitura do Outlook, alerta
preload.js              ponte segura com o renderer
outlook/agenda.ps1      Outlook (COM) -> JSON
renderer/app.js         estados da agenda, contagem, timeline, pílula
renderer/scene/         motor (escala inteira, 30 fps, tingimento, dissolve), céu, sorteio, sprites
renderer/scene/templates/
  paisagem.js, criaturas.js
  xadrez.js, tabuleiro.js, pecas.js, games.js
```

Template novo: um arquivo em `renderer/scene/templates/` com `atualizar`, `desenharFundo`,
`desenharMundo`, `tinta`, `definirAlerta`, `desenharMini` e `legenda`, mais uma linha em
`templates/index.js`. Com mais um template o sorteio de todos os dias muda (a semente divide pelo
número de cenas).
