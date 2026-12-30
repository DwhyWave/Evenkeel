/* Evenkeel: kategori koin (meme, DeFi, AI, dan seterusnya).
   Sumber utama: label kategori resmi MEXC di data kontrak dan label Binance. Daftar di bawah mengisi koin yang tidak diberi label bursa. */
(function (root) {
  'use strict';
  var T = root.T, X = root.BPFeed;
  var KAT = [['meme', 'Meme'], ['ai', 'AI'], ['defi', 'DeFi'], ['l1', 'Layer 1'], ['l2', 'Layer 2'], ['game', T('Game dan NFT')], ['rwa', 'RWA'], ['infra', T('Infrastruktur')], ['pow', 'PoW'], ['privasi', T('Privasi')], ['bursa', T('Token bursa')], ['baru', T('Baru|kategori')], ['nol', T('Fee 0%')], ['saham', T('Saham dan indeks')], ['komoditas', T('Emas dan komoditas')]];
  var DAFTAR = {
    meme: 'DOGE SHIB PEPE WIF BONK FLOKI TRUMP MELANIA FARTCOIN PNUT POPCAT MEW BRETT MOG TURBO NEIRO NEIROETH NEIROCTO BOME MEME PENGU SPX BAN GOAT MOODENG ACT CHILLGUY MYRO SLERF PONKE GIGA CAT WHY CHEEMS SATS ORDI RATS BABYDOGE LADYS AIDOGE COQ TOSHI DEGEN HIPPO MUBARAK BROCCOLI BROCCOLI714 BROCCOLIF3B TST USELESS JELLYJELLY VINE FWOG MICHI APU ANDY LANDWOLF KEKIUS DOG BANANAS31 SUNDOG PEOPLE SNEK WEN DOGS MEMEFI PIPPIN BUTTCOIN ELON KISHU SAMO HAMMY PUPS WOJAK BITCOIN HARRYPOTTERBITCOIN MIRA',
    ai: 'FET TAO RENDER RNDR WLD NEAR GRT AGIX OCEAN AKT ARKM AIXBT VIRTUAL AI16Z ELIZAOS ARC GRIFFAIN SWARMS ZEREBRO COOKIE CGPT AI PHA NMR IO ATH VANA KAITO GRASS SAHARA NIL PROMPT AVAAI ALCH AIOT 0G OPEN SENT ALLO TRAC LPT GLM CTXC ORAI FLOCK SKYAI PAAL AGT AIA HOLO',
    defi: 'UNI AAVE SKY MKR COMP CRV CVX SNX SUSHI 1INCH DYDX GMX GNS LDO RPL PENDLE JUP RAY ORCA ENA ETHFI EIGEN CAKE BAL YFI KNC ZRX BNT LQTY FXS FRAX SPELL JOE QUICK RDNT VELO AERO MORPHO RSR JTO DRIFT KMNO HYPE ASTER RUNE BAKE BEL ALPHA DODO PERP BANANA COW CETUS SYRUP RESOLV USUAL LISTA SOLV THE HOME BANK MAGMA TREE AVNT EDGE EUL FLUID SUN JST OSMO INJ LIT',
    l1: 'BTC ETH SOL BNB XRP ADA AVAX TRX DOT NEAR SUI APT TON ATOM ALGO HBAR XLM SEI INJ TIA KAS ICP FTM S EGLD XTZ EOS A VET ETC LTC BCH BSV NEO WAVES IOTA ZIL ONE KAVA ROSE CFX MINA FLOW ASTR CKB KLAY KAIA MOVE BERA IP MON HYPE XDC QTUM ONT ICX THETA LUNC LUNA CORE INIT SOMI XPL VANA SAGA ZETA TIA XMR ZEC DASH ETHW LUNANEW',
    l2: 'ARB OP POL MATIC STRK ZK MANTA METIS SCR LINEA BLAST IMX MNT LRC CELO MODE TAIKO MERL STX LUMIA ALT SKL SOPH CTSI BOBA ZKC MOVR DYM',
    game: 'AXS SAND MANA GALA ENJ ILV YGG PIXEL BIGTIME PORTAL RON MAGIC ACE XAI BEAM GMT SLP TLM ALICE MBOX HIGH DAR VOXEL GHST SUPER CATI HMSTR NOT MAVIA NXPC PRIME MYRIA WAXP APE BLUR LOOKS ME MAJOR CHZ IMX NFT GOG',
    rwa: 'ONDO OM POLYX CFG TRU PLUME CTC GFI HUMA SYRUP USUAL RSR XDC',
    infra: 'LINK FIL AR GRT PYTH AXL ZRO W BAND API3 TRB UMA STORJ SC ANKR POKT FLUX HNT IOTX JASMY LPT THETA RLC GLM ENS SSV ICP AKT ICNT WAL PEAQ GEOD AIOT RED QNT ID MASK SIGN LAYER NEWT WCT',
    pow: 'BTC LTC DOGE BCH ETC KAS ZEC DASH RVN XMR CKB ERG ZEN CFX DCR ETHW BSV DGB SC ALPH QUBIC',
    privasi: 'XMR ZEC DASH ZEN SCRT ROSE DUSK NYM FIRO',
    bursa: 'BNB OKB GT MX KCS CRO BGB LEO WOO'
  };
  var K = {}, k, L2 = {}; for (k in DAFTAR) DAFTAR[k].split(' ').forEach(function (c) { (K[c] = K[c] || {})[k] = 1; }); DAFTAR.l2.split(' ').forEach(function (c) { L2[c] = 1; });
  /* Label bursa -> kategori di aplikasi. MEXC memakai satu label "layer2" untuk semua blockchain, jadi dipisah lagi memakai daftar di atas. */
  function terjemah(l, c) {
    l = l.toLowerCase().replace(/^mc-trade-zone-/, ''); if (/meme/.test(l)) return 'meme'; if (/^ai$|^aiagent$|^aicomput|^aistorage/.test(l)) return 'ai'; if (/defi|perpdex|^dex|lending|staking/.test(l)) return 'defi'; if (/layer-?1/.test(l)) return 'l1'; if (/layer-?2/.test(l)) return L2[c] || l === 'layer-2' ? 'l2' : 'l1'; if (/gam|metaverse|^nft$/.test(l)) return 'game';
    if (l === 'rwa') return 'rwa'; if (/infrastructure|storage|oracle|depin|^web3$/.test(l)) return 'infra'; if (l === 'pow') return 'pow'; if (/^priv/.test(l)) return 'privasi'; if (l === 'contract-new') return 'baru'; if (/metals|commodit|energy/.test(l)) return 'komoditas'; if (/stock|^etf$|aerospace|^ind(ex|ices)|forex/.test(l)) return 'saham'; return null;
  }
  function label(c, a) { var o = {}; a.forEach(function (l) { var x = terjemah(l, c); if (x) o[x] = 1; }); if (o.komoditas) o = { komoditas: 1 }; else if (o.saham) o = { saham: 1 }; return Object.keys(o).join(' '); } // -> 'meme ai'
  // Kategori satu koin. s: label tersimpan dari bursa {KOIN: 'meme ai'}
  function dari(base, s) { var c = X.urai(base)[0], o = {}, b = s && (s[base] || s[c]); if (b) b.split(' ').forEach(function (x) { o[x] = 1; }); if (o.saham || o.komoditas) return o; for (var x in K[c]) o[x] = 1; if (o.l2) delete o.l1; return o; }
  root.BPKategori = { KAT: KAT, dari: dari, label: label, nama: function (k) { var x = KAT.filter(function (a) { return a[0] === k; })[0]; return x ? x[1] : ''; } };
})(typeof self !== 'undefined' ? self : this);
