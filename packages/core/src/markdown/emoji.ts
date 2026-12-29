import { TokenizerAndRendererExtension } from 'marked';
import { EMOJI_MAP } from './emoji-map';

export interface EmojiToken {
    type: 'emoji';
    raw: string;
    name: string;
    emoji: string;
}

const EMOJI_SHORTCODE_RULE = /^:([a-z0-9_+-]+):/i;
const EMOJI_START_RULE = /:[a-z0-9_+-]+:/i;

export const emoji: TokenizerAndRendererExtension = {
    name: 'emoji',
    level: 'inline',
    start(src: string) {
        return EMOJI_START_RULE.exec(src)?.index;
    },
    tokenizer(src: string) {
        const match = EMOJI_SHORTCODE_RULE.exec(src);
        if (!match) {
            return;
        }
        const name = match[1];
        const emojiChar = EMOJI_MAP[name] ?? EMOJI_MAP[name.toLowerCase()];
        if (!emojiChar) {
            return;
        }
        const token: EmojiToken = {
            type: 'emoji',
            raw: match[0],
            name,
            emoji: emojiChar,
        };
        return token;
    },
    renderer(token: EmojiToken) {
        return token.emoji;
    },
};

export function getBuiltInEmojiMap(): Readonly<Record<string, string>> {
    return EMOJI_MAP;
}
