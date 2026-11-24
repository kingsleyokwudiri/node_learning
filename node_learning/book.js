class Book {
  constructor({ id, title, author, year }) {
    this.id = id;
    this.title = title;
    this.author = author;
    this.year = year;
  }

  describe() {
    return this.year
      ? `${this.title} by ${this.author} (${this.year})`
      : `${this.title} by ${this.author}`;
  }
}

module.exports = Book;
