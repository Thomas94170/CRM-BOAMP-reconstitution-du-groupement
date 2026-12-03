'use client';

import { motion } from 'motion/react';

export function SplitText({
  text,
  italicWord,
  delayOffset = 0,
}: {
  text: string;
  italicWord?: string;
  delayOffset?: number;
}) {
  const words = text.split(' ');
  return (
    <span className="inline-block" style={{ clipPath: 'inset(0 -0.1em -0.15em)' }}>
      {words.map((word, idx) => {
        const isItalic = italicWord && word.replace(/[.,]/g, '') === italicWord;
        return (
          <motion.span
            key={`${word}-${idx}`}
            initial={{ y: '110%' }}
            whileInView={{ y: '0%' }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{
              duration: 0.5,
              delay: delayOffset + idx * 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`inline-block ${isItalic ? 'italic' : ''}`}
          >
            {word}
            {idx < words.length - 1 ? '\u00A0' : ''}
          </motion.span>
        );
      })}
    </span>
  );
}
