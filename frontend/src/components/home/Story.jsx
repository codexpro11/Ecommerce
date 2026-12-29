import { Link } from 'react-router-dom';
import rolls1400 from '../../assets/rolls-1400.webp';
import rolls720 from '../../assets/rolls-720.webp';
import { useChat } from '../../context/contexts';
import Reveal from '../ui/Reveal';
import './Story.css';

export default function Story() {
  const { open: openChat } = useChat();
  return (
    <section className="container section story" aria-labelledby="story">
      <Reveal className="story-text">
        <h2 id="story" className="section-title">
          Paper, daylight, and the thing itself.
        </h2>
        <p>
          We treat the shop like a photo studio. Every product gets the same sheet of coloured paper and the same light,
          so they are easy to compare.
        </p>
        <p>
          The stock count on each page is the real one. If it says three are left, three are left. And if you would
          rather ask than read, the assistant knows the catalogue.
        </p>
        <div className="story-links">
          <Link to="/products" className="text-link">
            Look around
          </Link>
          <button type="button" className="text-link" onClick={() => openChat()}>
            Ask the assistant
          </button>
        </div>
      </Reveal>
      <Reveal className="story-photo">
        <img
          src={rolls1400}
          srcSet={`${rolls720} 720w, ${rolls1400} 1400w`}
          sizes="(min-width: 900px) 50vw, 100vw"
          width="1400"
          height="1575"
          loading="lazy"
          alt="Rolls of coloured backdrop paper standing in sunlight"
        />
      </Reveal>
    </section>
  );
}
