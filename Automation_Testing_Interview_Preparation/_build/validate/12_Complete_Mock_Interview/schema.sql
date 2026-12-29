CREATE TABLE members (
  member_id  INTEGER PRIMARY KEY,
  name       VARCHAR(50) NOT NULL,
  city       VARCHAR(30) NOT NULL,
  joined_on  DATE NOT NULL
);
CREATE TABLE books (
  book_id        INTEGER PRIMARY KEY,
  title          VARCHAR(100) NOT NULL,
  author         VARCHAR(50)  NOT NULL,
  genre          VARCHAR(20)  NOT NULL,
  copies         INTEGER NOT NULL CHECK (copies >= 0)
);
CREATE TABLE loans (
  loan_id      INTEGER PRIMARY KEY,
  book_id      INTEGER NOT NULL REFERENCES books(book_id),
  member_id    INTEGER NOT NULL REFERENCES members(member_id),
  loaned_on    DATE NOT NULL,
  due_on       DATE NOT NULL,
  returned_on  DATE              -- NULL = still borrowed
);

INSERT INTO members VALUES
 (1,'Asha','Pune','2024-01-10'),
 (2,'Ravi','Bengaluru','2024-03-22'),
 (3,'Meera','Pune','2025-02-01'),
 (4,'Karan','Chennai','2025-06-15'),
 (5,'Nisha','Bengaluru','2026-01-05');

INSERT INTO books VALUES
 (101,'Clean Code','Robert Martin','Tech',2),
 (102,'The Pragmatic Programmer','Hunt & Thomas','Tech',1),
 (103,'Atomic Habits','James Clear','Self-help',3),
 (104,'Sapiens','Yuval Harari','History',1),
 (105,'Deep Work','Cal Newport','Self-help',2),
 (106,'Refactoring','Martin Fowler','Tech',1);

INSERT INTO loans VALUES
 (1,101,1,'2026-11-01','2026-11-15','2026-11-14'),
 (2,103,1,'2026-11-20','2026-12-04',NULL),
 (3,101,2,'2026-11-25','2026-12-09',NULL),
 (4,102,2,'2026-12-01','2026-12-15',NULL),
 (5,103,3,'2026-10-01','2026-10-15','2026-10-20'),
 (6,104,3,'2026-12-10','2026-12-24',NULL),
 (7,101,3,'2026-12-12','2026-12-26',NULL),
 (8,103,4,'2026-12-05','2026-12-19','2026-12-18'),
 (9,105,2,'2026-09-01','2026-09-15','2026-09-14'),
 (10,103,2,'2026-12-14','2026-12-28',NULL);
