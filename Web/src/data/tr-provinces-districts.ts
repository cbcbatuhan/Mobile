/**
 * Şehir → ilçe listeleri (bakıcı / konum seçicileri).
 * Büyük illerde yaygın ilçeler; diğer illerde en az "Merkez" ile select zorunluluğu sağlanır.
 * İstanbul tüm ilçeleriyle doldurulmuştur (örnek gereksinimi).
 */

export type TrProvince = { name: string; districts: readonly string[] };

const ISTANBUL_DISTRICTS: readonly string[] = [
  "Adalar",
  "Arnavutköy",
  "Ataşehir",
  "Avcılar",
  "Bağcılar",
  "Bahçelievler",
  "Bakırköy",
  "Başakşehir",
  "Bayrampaşa",
  "Beşiktaş",
  "Beykoz",
  "Beylikdüzü",
  "Beyoğlu",
  "Büyükçekmece",
  "Çatalca",
  "Çekmeköy",
  "Esenler",
  "Esenyurt",
  "Eyüpsultan",
  "Fatih",
  "Gaziosmanpaşa",
  "Güngören",
  "Kadıköy",
  "Kağıthane",
  "Kartal",
  "Küçükçekmece",
  "Maltepe",
  "Pendik",
  "Sancaktepe",
  "Sarıyer",
  "Silivri",
  "Şile",
  "Şişli",
  "Sultanbeyli",
  "Sultangazi",
  "Tuzla",
  "Ümraniye",
  "Üsküdar",
  "Zeytinburnu",
] as const;

/** Alfabetik (tr) şehir adı → ilçeler */
export const TR_PROVINCES: readonly TrProvince[] = [
  { name: "Adana", districts: ["Aladağ", "Ceyhan", "Çukurova", "Feke", "İmamoğlu", "Karaisalı", "Karataş", "Kozan", "Pozantı", "Saimbeyli", "Sarıçam", "Seyhan", "Tufanbeylı", "Yumurtalık", "Yüreğir"] },
  { name: "Ankara", districts: ["Akyurt", "Altındağ", "Ayaş", "Bala", "Beypazarı", "Çamlıdere", "Çankaya", "Çubuk", "Elmadağ", "Etimesgut", "Evren", "Gölbaşı", "Güdül", "Haymana", "Kahramankazan", "Kalecik", "Keçiören", "Kızılcahamam", "Mamak", "Nallıhan", "Polatlı", "Pursaklar", "Sincan", "Şereflikoçhisar", "Yenimahalle"] },
  { name: "Antalya", districts: ["Akseki", "Aksu", "Alanya", "Demre", "Döşemealtı", "Elmalı", "Finike", "Gazipaşa", "Gündoğmuş", "İbradı", "Kaş", "Kemer", "Kepez", "Konyaaltı", "Korkuteli", "Kumluca", "Manavgat", "Muratpaşa", "Serik"] },
  { name: "Aydın", districts: ["Bozdoğan", "Buharkent", "Çine", "Didim", "Efeler", "Germencik", "İncirliova", "Karacasu", "Karpuzlu", "Koçarlı", "Köşk", "Kuşadası", "Kuyucak", "Nazilli", "Söke", "Sultanhisar", "Yenipazar"] },
  { name: "Balıkesir", districts: ["Altıeylül", "Ayvalık", "Balya", "Bandırma", "Bigadiç", "Burhaniye", "Dursunbey", "Edremit", "Erdek", "Gömeç", "Gönen", "Havran", "İvrindi", "Karesi", "Kepsut", "Manyas", "Marmara", "Savaştepe", "Sındırgı", "Susurluk"] },
  { name: "Bursa", districts: ["Büyükorhan", "Gemlik", "Gürsu", "Harmancık", "İnegöl", "İznik", "Karacabey", "Keles", "Kestel", "Mudanya", "Mustafakemalpaşa", "Nilüfer", "Orhaneli", "Orhangazi", "Osmangazi", "Yenişehir", "Yıldırım"] },
  { name: "Denizli", districts: ["Acıpayam", "Babadağ", "Baklan", "Bekilli", "Beyağaç", "Bozkurt", "Buldan", "Çal", "Çameli", "Çardak", "Çivril", "Güney", "Honaz", "Kale", "Merkezefendi", "Pamukkale", "Sarayköy", "Serinhisar", "Tavas"] },
  { name: "Diyarbakır", districts: ["Bağlar", "Bismil", "Çermik", "Çınar", "Çüngüş", "Dicle", "Eğil", "Ergani", "Hani", "Hazro", "Kayapınar", "Kocaköy", "Kulp", "Lice", "Silvan", "Sur", "Yenişehir"] },
  { name: "Eskişehir", districts: ["Alpu", "Beylikova", "Çifteler", "Günyüzü", "Han", "İnönü", "Mahmudiye", "Mihalgazi", "Mihalıççık", "Odunpazarı", "Sarıcakaya", "Seyitgazi", "Sivrihisar", "Tepebaşı"] },
  { name: "Gaziantep", districts: ["Araban", "İslahiye", "Karkamış", "Nizip", "Nurdağı", "Oğuzeli", "Şahinbey", "Şehitkamil", "Yavuzeli"] },
  { name: "İstanbul", districts: ISTANBUL_DISTRICTS },
  { name: "İzmir", districts: ["Aliağa", "Balçova", "Bayındır", "Bayraklı", "Bergama", "Beydağ", "Bornova", "Buca", "Çeşme", "Çiğli", "Dikili", "Foça", "Gaziemir", "Güzelbahçe", "Karabağlar", "Karaburun", "Karşıyaka", "Kemalpaşa", "Kınık", "Kiraz", "Konak", "Menderes", "Menemen", "Narlıdere", "Ödemiş", "Seferihisar", "Selçuk", "Tire", "Torbalı", "Urla"] },
  { name: "Kayseri", districts: ["Akkışla", "Bünyan", "Develi", "Felahiye", "Hacılar", "İncesu", "Kocasinan", "Melikgazi", "Özvatan", "Pınarbaşı", "Sarıoğlan", "Sarız", "Talas", "Tomarza", "Yahyalı", "Yeşilhisar"] },
  { name: "Kocaeli", districts: ["Başiskele", "Çayırova", "Darıca", "Derince", "Dilovası", "Gebze", "Gölcük", "İzmit", "Kandıra", "Karamürsel", "Kartepe", "Körfez"] },
  { name: "Konya", districts: ["Ahırlı", "Akören", "Akşehir", "Altınekin", "Beyşehir", "Bozkır", "Cihanbeyli", "Çeltik", "Çumra", "Derbent", "Derebucak", "Doğanhisar", "Emirgazi", "Ereğli", "Güneysınır", "Hadim", "Halkapınar", "Hüyük", "Ilgın", "Kadınhanı", "Karapınar", "Karatay", "Kulu", "Meram", "Sarayönü", "Selçuklu", "Seydişehir", "Taşkent", "Tuzlukçu", "Yalıhüyük", "Yunak"] },
  { name: "Mersin", districts: ["Akdeniz", "Anamur", "Aydıncık", "Bozyazı", "Çamlıyayla", "Erdemli", "Gülnar", "Mezitli", "Mut", "Silifke", "Tarsus", "Toroslar", "Yenişehir"] },
  { name: "Samsun", districts: ["Alaçam", "Asarcık", "Atakum", "Ayvacık", "Bafra", "Canik", "Çarşamba", "Havza", "İlkadım", "Kavak", "Ladik", "Ondokuzmayıs", "Salıpazarı", "Tekkeköy", "Terme", "Vezirköprü", "Yakakent"] },
  { name: "Şanlıurfa", districts: ["Akçakale", "Birecik", "Bozova", "Ceylanpınar", "Eyyübiye", "Halfeti", "Haliliye", "Harran", "Hilvan", "Karaköprü", "Siverek", "Suruç", "Viranşehir"] },
  { name: "Trabzon", districts: ["Akçaabat", "Araklı", "Arsin", "Beşikdüzü", "Çarşıbaşı", "Çaykara", "Dernekpazarı", "Düzköy", "Hayrat", "Köprübaşı", "Maçka", "Of", "Ortahisar", "Sürmene", "Şalpazarı", "Tonya", "Vakfıkebir", "Yomra"] },
  { name: "Van", districts: ["Bahçesaray", "Başkale", "Çaldıran", "Çatak", "Edremit", "Erciş", "Gevaş", "Gürpınar", "İpekyolu", "Muradiye", "Özalp", "Saray", "Tuşba"] },
  // Diğer iller: kullanıcı ilçe seçimi zorunluluğu için en az bir seçenek
  { name: "Adıyaman", districts: ["Merkez", "Besni", "Gölbaşı", "Kahta"] },
  { name: "Afyonkarahisar", districts: ["Merkez", "Sandıklı", "Dinar", "Bolvadin"] },
  { name: "Ağrı", districts: ["Merkez", "Doğubayazıt", "Patnos", "Diyadin"] },
  { name: "Amasya", districts: ["Merkez", "Merzifon", "Suluova", "Taşova"] },
  { name: "Artvin", districts: ["Merkez", "Hopa", "Yusufeli", "Arhavi"] },
  { name: "Batman", districts: ["Merkez", "Hasankeyf", "Kozluk", "Sason"] },
  { name: "Bilecik", districts: ["Merkez", "Bozüyük", "Osmaneli", "Pazaryeri"] },
  { name: "Bingöl", districts: ["Merkez", "Genç", "Solhan", "Kiğı"] },
  { name: "Bitlis", districts: ["Merkez", "Tatvan", "Ahlat", "Hizan"] },
  { name: "Bolu", districts: ["Merkez", "Gerede", "Mudurnu", "Seben"] },
  { name: "Burdur", districts: ["Merkez", "Bucak", "Gölhisar", "Yeşilova"] },
  { name: "Çanakkale", districts: ["Merkez", "Biga", "Çan", "Gelibolu"] },
  { name: "Çankırı", districts: ["Merkez", "Çerkeş", "Ilgaz", "Şabanözü"] },
  { name: "Çorum", districts: ["Merkez", "Osmancık", "Sungurlu", "İskilip"] },
  { name: "Edirne", districts: ["Merkez", "Keşan", "Uzunköprü", "Havsa"] },
  { name: "Elazığ", districts: ["Merkez", "Kovancılar", "Karakoçan", "Maden"] },
  { name: "Erzincan", districts: ["Merkez", "Çayırlı", "Kemaliye", "Refahiye"] },
  { name: "Erzurum", districts: ["Merkez", "Palandöken", "Yakutiye", "Aziziye", "Horasan"] },
  { name: "Giresun", districts: ["Merkez", "Bulancak", "Espiye", "Tirebolu"] },
  { name: "Gümüşhane", districts: ["Merkez", "Kelkit", "Şiran", "Köse"] },
  { name: "Hakkari", districts: ["Merkez", "Şemdinli", "Yüksekova", "Çukurca"] },
  { name: "Hatay", districts: ["Antakya", "Defne", "İskenderun", "Samandağ", "Dörtyol"] },
  { name: "Iğdır", districts: ["Merkez", "Aralık", "Tuzluca", "Karakoyunlu"] },
  { name: "Isparta", districts: ["Merkez", "Yalvaç", "Eğirdir", "Şarkikaraağaç"] },
  { name: "Karabük", districts: ["Merkez", "Safranbolu", "Eflani", "Eskipazar"] },
  { name: "Karaman", districts: ["Merkez", "Ermenek", "Ayrancı", "Kazımkarabekir"] },
  { name: "Kars", districts: ["Merkez", "Sarıkamış", "Kağızman", "Digor"] },
  { name: "Kastamonu", districts: ["Merkez", "Tosya", "Taşköprü", "Cide"] },
  { name: "Kırıkkale", districts: ["Merkez", "Keskin", "Delice", "Sulakyurt"] },
  { name: "Kırklareli", districts: ["Merkez", "Lüleburgaz", "Babaeski", "Vize"] },
  { name: "Kırşehir", districts: ["Merkez", "Kaman", "Mucur", "Boztepe"] },
  { name: "Kilis", districts: ["Merkez", "Musabeyli", "Polateli", "Elbeyli"] },
  { name: "Kütahya", districts: ["Merkez", "Tavşanlı", "Simav", "Gediz"] },
  { name: "Malatya", districts: ["Battalgazi", "Yeşilyurt", "Darende", "Hekimhan"] },
  { name: "Manisa", districts: ["Şehzadeler", "Yunusemre", "Akhisar", "Salihli", "Turgutlu"] },
  { name: "Mardin", districts: ["Artuklu", "Kızıltepe", "Midyat", "Nusaybin", "Derik"] },
  { name: "Muğla", districts: ["Menteşe", "Bodrum", "Fethiye", "Marmaris", "Milas"] },
  { name: "Muş", districts: ["Merkez", "Bulanık", "Malazgirt", "Varto"] },
  { name: "Nevşehir", districts: ["Merkez", "Ürgüp", "Avanos", "Derinkuyu"] },
  { name: "Niğde", districts: ["Merkez", "Bor", "Çiftlik", "Ulukışla"] },
  { name: "Ordu", districts: ["Altınordu", "Ünye", "Fatsa", "Perşembe", "Korgan"] },
  { name: "Osmaniye", districts: ["Merkez", "Kadirli", "Düziçi", "Bahçe"] },
  { name: "Rize", districts: ["Merkez", "Çayeli", "Pazar", "Ardeşen"] },
  { name: "Sakarya", districts: ["Adapazarı", "Serdivan", "Akyazı", "Hendek", "Kocaali"] },
  { name: "Siirt", districts: ["Merkez", "Kurtalan", "Pervari", "Baykan"] },
  { name: "Sinop", districts: ["Merkez", "Boyabat", "Gerze", "Ayancık"] },
  { name: "Sivas", districts: ["Merkez", "Şarkışla", "Yıldızeli", "Suşehri"] },
  { name: "Tekirdağ", districts: ["Süleymanpaşa", "Çorlu", "Çerkezköy", "Malkara"] },
  { name: "Tokat", districts: ["Merkez", "Erbaa", "Niksar", "Turhal"] },
  { name: "Tunceli", districts: ["Merkez", "Pertek", "Çemişgezek", "Hozat"] },
  { name: "Uşak", districts: ["Merkez", "Banaz", "Eşme", "Sivaslı"] },
  { name: "Yalova", districts: ["Merkez", "Çınarcık", "Termal", "Armutlu"] },
  { name: "Yozgat", districts: ["Merkez", "Sorgun", "Akdağmadeni", "Boğazlıyan"] },
  { name: "Zonguldak", districts: ["Merkez", "Ereğli", "Çaycuma", "Devrek"] },
] as const;

const provinceByName = new Map<string, readonly string[]>(
  TR_PROVINCES.map((p) => [p.name, p.districts]),
);

/** Alfabetik (tr) şehir adları */
export function listTrProvinceNames(): string[] {
  return [...provinceByName.keys()].sort((a, b) => a.localeCompare(b, "tr"));
}

/** Seçilen şehre göre ilçeler (bilinmeyen şehir → boş) */
export function listDistrictsForProvince(provinceName: string): string[] {
  const d = provinceByName.get(provinceName);
  return d ? [...d].sort((a, b) => a.localeCompare(b, "tr")) : [];
}

export function isDistrictValidForProvince(provinceName: string, districtName: string): boolean {
  const d = listDistrictsForProvince(provinceName);
  return d.includes(districtName);
}
