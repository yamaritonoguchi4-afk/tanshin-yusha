import type { NpcPersona } from '../types';

const CHILD_LABEL_RE =
  /子ども|子供|幼児|園児|小学生|少年|少女|坊や|男の子|女の子|チビ|末っ子|児童|孫娘|孫息子|赤ちゃん|赤ん坊|キッズ|中学生/;

const ELDER_LABEL_RE =
  /老人|老夫婦|老いた|老婆|老漁師|老職人|老店主|長老|おじい|おばあ|おばぁ|おじぃ|じい|ばあ|ばぁ|爺|婆|翁|嫗|隠居|古参|高齢|退職|定年|退役|シニア|元自治会長|元漁師|元消防士|元記者|元教師|元駅長|元工場長|元船長|元杜氏|元看守|元校長|元技師|元板前|元女将|元大工|元助産師/;

const MALE_LABEL_RE =
  /夫$|父$|男$|兄$|弟$|息子|青年|親父|おじさん|マスター|おじき|紳士|ボーイ|少年|漁師|警備員|大工|番人|長男|次男|主人|彼氏|運転手|僧侶|坊主|職人/;

const FEMALE_LABEL_RE =
  /妻|母|娘|姉|妹|女|婦人|マダム|女将|仲居|花嫁|新婦|看護|保育|巫女|メイド|ウェイトレス|ママ|おばさん|レディ|彼女|OL|女子|姫|姉御|姑|嫁|夫人|主婦|ミセス|ミス|お姉|お嬢|おかん|寮母|家政婦|裁縫|編み物|花屋|パン屋|美容/;

const CHILD_LINE_RE =
  /^(?:ねえねえ|ねぇねぇ|おねえちゃん|おにいちゃん|ママ|パパ|ぼく、|ぼくね|わたしね|あのね、|わーい|すごーい)/;

const ELDER_LINE_RE =
  /(?:ワシ|儂|わしら|昔はな|若い頃は|もう年じゃ|長生き|孫が|孫に|腰が|膝が|わしの|老い先)/;

const MALE_LINE_RE =
  /(?:俺|僕|ぼく|ワシ|儂|わし|だぜ|だろ|だよな|じゃねえ|かなあ|だな|親父)/;

const FEMALE_LINE_RE =
  /(?:かしら|わよ|なのよ|だもの|だわ|のよ|あたし|わたし|私[、はがをものね]|あら、|ねえ、|ねぇ、|夫が|旦那が|主人が|彼氏が|妊娠|出産|口紅|指輪|あの人[はがを])/;

export function inferNpcPersona(label: string, line: string): NpcPersona {
  if (CHILD_LABEL_RE.test(label) || (CHILD_LINE_RE.test(line) && !MALE_LABEL_RE.test(label))) {
    return 'child';
  }
  if (ELDER_LABEL_RE.test(label) || (ELDER_LINE_RE.test(line) && !CHILD_LABEL_RE.test(label))) {
    return 'elder';
  }
  if (FEMALE_LABEL_RE.test(label)) {
    return 'female';
  }
  if (!MALE_LABEL_RE.test(label) && !MALE_LINE_RE.test(line) && FEMALE_LINE_RE.test(line)) {
    return 'female';
  }
  return 'male';
}
