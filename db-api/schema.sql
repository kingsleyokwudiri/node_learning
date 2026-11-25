CREATE TABLE books (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL
);

INSERT INTO books (title, author) VALUES
  ('Things Fall Apart', 'Chinua Achebe'),
  ('Half of a Yellow Sun', 'Chimamanda Adichie'),
  ('Death and the King''s Horseman', 'Wole Soyinka');
