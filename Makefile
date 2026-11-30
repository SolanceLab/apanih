# `make test` runs every test in this repo.
.PHONY: test
test:
	node --test tests/*.test.js
