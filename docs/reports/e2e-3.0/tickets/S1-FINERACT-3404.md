FINERACT-3404 (Bug)
Title: Fix NullPointerException in DelinquencyWritePlatformServiceImpl#isOverlapped for open-ended ranges
Description: Creating or updating a delinquency bucket fails with a NullPointerException when one of its delinquency ranges is open-ended (a range with a minimum age but no maximum age, for example "90 days and more"). The overlap check between the bucket's ranges throws instead of either accepting the bucket or reporting an overlap.
