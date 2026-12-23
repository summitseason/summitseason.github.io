// Ficha de cada montaña. Los datos pesados están en maps/<id>.js y las fotos en img/<id>*.jpg: solo se bajan al elegirla.
(typeof window != 'undefined' ? window : globalThis).MAPS = {
 cerler: {"n":"Cerler","where":"Benasque, Huesca","base":"El Molino","km":80,"d":"El desnivel más largo: del pueblo al Gallinero y, detrás, el valle de Ampriu.","t":0,"names":["Gallinero","Cogulla","Rincón del Cielo","Robellons","Sarrau","Basibé","Ampriu","Batisielles","El Molino","Ardonés","Cibollés","Rabaltueras"],"sc":24,"h0":1511,"zero":598},
 masella: {"n":"Masella","where":"Alp, Girona","base":"Pla de Masella","km":74,"d":"Bosque hasta media ladera y la Tosa arriba. Al otro lado, La Molina.","t":0,"names":["La Tosa","Coma Pregona","Coma Oriola","La Pia","Familiar","Rovellons","Plana","Enamorats","Cap del Bosc","Set Fonts","Rasos","La Pleta"],"sc":20,"h0":1624,"zero":621},
 grandvalira: {"n":"Grandvalira","where":"Soldeu, Andorra","base":"Soldeu","km":215,"d":"La más grande: Soldeu, El Tarter, Grau Roig y el Pas de la Casa.","t":-1,"names":["Espiolets","Tosa Espiolets","Pla de les Pedres","Llosada","Riba","El Tarter","Solana","Solanelles","Assaladors","Pi de Migdia","Cubil","Enradort"],"sc":24,"h0":1821,"zero":551},
};
if (typeof module != 'undefined') { module.exports = globalThis.MAPS; for (const k in globalThis.MAPS) require('./maps/' + k + '.js'); }
