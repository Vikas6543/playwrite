-- Q1 overdue
SELECT m.name, b.title, l.due_on,
       CAST(julianday('2026-12-20') - julianday(l.due_on) AS INTEGER) AS days_overdue
FROM loans l
JOIN members m ON m.member_id = l.member_id
JOIN books   b ON b.book_id   = l.book_id
WHERE l.returned_on IS NULL
  AND l.due_on < '2026-12-20'
ORDER BY days_overdue DESC;
-- Q2 never borrowed
SELECT b.book_id, b.title
FROM books b
LEFT JOIN loans l ON l.book_id = b.book_id
WHERE l.loan_id IS NULL;
-- Q3 availability
SELECT b.title, b.copies,
       COUNT(l.loan_id) AS on_loan,
       b.copies - COUNT(l.loan_id) AS available
FROM books b
LEFT JOIN loans l
       ON l.book_id = b.book_id
      AND l.returned_on IS NULL
GROUP BY b.book_id, b.title, b.copies
ORDER BY available ASC, b.title;
-- Q4 most borrowed per genre (window)
WITH counts AS (
  SELECT b.genre, b.title, COUNT(*) AS times_borrowed
  FROM loans l
  JOIN books b ON b.book_id = l.book_id
  GROUP BY b.genre, b.book_id, b.title
),
ranked AS (
  SELECT genre, title, times_borrowed,
         RANK() OVER (PARTITION BY genre ORDER BY times_borrowed DESC) AS rnk
  FROM counts
)
SELECT genre, title, times_borrowed
FROM ranked
WHERE rnk = 1
ORDER BY genre;
-- Q5 members with >= 3 loans in 2026 with city
SELECT m.name, m.city, COUNT(*) AS loans_2026
FROM members m
JOIN loans l ON l.member_id = m.member_id
WHERE l.loaned_on >= '2026-01-01'
GROUP BY m.member_id, m.name, m.city
HAVING COUNT(*) >= 3
ORDER BY loans_2026 DESC;
-- Q6 data integrity: over-lent books
SELECT b.title, b.copies, COUNT(*) AS active_loans
FROM books b
JOIN loans l ON l.book_id = b.book_id AND l.returned_on IS NULL
GROUP BY b.book_id, b.title, b.copies
HAVING COUNT(*) > b.copies;
-- Q7 returned late
SELECT m.name, b.title, l.due_on, l.returned_on
FROM loans l
JOIN members m ON m.member_id = l.member_id
JOIN books b ON b.book_id = l.book_id
WHERE l.returned_on > l.due_on;
-- Q8 members with no loans
SELECT m.name FROM members m
WHERE NOT EXISTS (SELECT 1 FROM loans l WHERE l.member_id = m.member_id);
