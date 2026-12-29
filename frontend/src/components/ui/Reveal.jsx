import * as M from 'motion/react-m';

const EASE = [0.22, 1, 0.36, 1];

/** Fades its content up once, when it scrolls into view. `index` staggers neighbours. */
export default function Reveal({ as = 'div', index = 0, children, ...props }) {
  const Tag = M[as];
  return (
    <Tag
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.7, ease: EASE, delay: (index % 4) * 0.07 }}
      {...props}
    >
      {children}
    </Tag>
  );
}
