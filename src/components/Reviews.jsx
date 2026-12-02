import { useState } from 'react';
import { useReviews } from '../reviews.js';

export function Stars({ value, count, size = 'sm' }) {
  if (value == null) return <span className="muted small">No ratings yet</span>;
  const full = Math.round(value * 2) / 2;
  return (
    <span className={`stars ${size}`} aria-label={`${value.toFixed(1)} out of 5 stars from ${count} review${count === 1 ? '' : 's'}`}>
      <span className="stars-row" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={full >= i ? 'on' : full >= i - 0.5 ? 'half' : ''}>★</i>)}
      </span>
      <b>{value.toFixed(1)}</b>{count != null && <span className="muted">({count})</span>}
    </span>
  );
}

function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <span className="star-input" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button type="button" key={i} role="radio" aria-checked={value === i} aria-label={`${i} star${i > 1 ? 's' : ''}`}
          className={(hover || value) >= i ? 'on' : ''} onMouseEnter={() => setHover(i)} onClick={() => onChange(i)}>★</button>
      ))}
    </span>
  );
}

/**
 * Reviews for a coach or an event series. Only people who signed up can review (canReview),
 * and each person has one review per target, which they can update or remove.
 */
export function ReviewsBlock({ target, sample, canReview, reviewer, why = 'Join a session to leave a review.' }) {
  const { list, avg, count, mineBy, add, remove } = useReviews(target, { sample });
  const mine = reviewer ? mineBy(reviewer) : null;
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [text, setText] = useState(mine?.text ?? '');
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? list : list.slice(0, 4);

  return (
    <div className="reviews">
      <div className="reviews-head"><Stars value={avg} count={count} size="md" />{list.some((r) => r.sample) && <span className="badge b-sample">Includes sample reviews</span>}</div>
      {canReview && (!mine || editing) ? (
        <form className="review-form" onSubmit={(e) => { e.preventDefault(); if (!stars) return; add({ by: reviewer, stars, text: text.trim().slice(0, 500) }); setEditing(false); }}>
          <StarInput value={stars} onChange={setStars} />
          <textarea rows="2" value={text} onChange={(e) => setText(e.target.value)} placeholder="What was it like? (optional)" maxLength={500} aria-label="Review" />
          <div className="actions"><button type="submit" className="btn primary small" disabled={!stars}>{mine ? 'Update review' : 'Post review'}</button>{editing && <button type="button" className="btn ghost small" onClick={() => setEditing(false)}>Cancel</button>}</div>
        </form>
      ) : canReview && mine ? (
        <p className="small">You rated this {mine.stars}★. <button type="button" className="linkish" onClick={() => setEditing(true)}>Edit</button> · <button type="button" className="linkish" onClick={() => { remove(reviewer); setStars(0); setText(''); }}>Delete</button></p>
      ) : <p className="muted small">{why}</p>}
      <ul className="review-list">
        {shown.map((r, i) => (
          <li key={`${r.by}-${i}`}>
            <div className="review-top"><b>{r.by}</b><span className="stars-row xs" aria-label={`${r.stars} stars`}>{'★'.repeat(r.stars)}<span className="off">{'★'.repeat(5 - r.stars)}</span></span><span className="muted small">{new Date(r.at).toLocaleDateString()}{r.sample ? ' · sample' : ''}</span></div>
            {r.text && <p className="small">{r.text}</p>}
          </li>
        ))}
      </ul>
      {list.length > 4 && <button type="button" className="linkish" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${list.length} reviews`}</button>}
    </div>
  );
}
