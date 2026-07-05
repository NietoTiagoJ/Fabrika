from django.test import TestCase

from quotes.models import generate_unique_quote_number


class QuoteNumberGenerationTests(TestCase):
    def test_generate_unique_quote_number_avoids_existing_values(self):
        existing = ["Q-000001", "Q-000002", "Q-000003"]

        result = generate_unique_quote_number(existing_numbers=existing)

        self.assertNotIn(result, existing)
        self.assertTrue(result.startswith("Q-"))
