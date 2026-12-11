FINERACT-3394 (Bug)
Title: Share redemption lock-in check must subtract all prior redemptions
Description: When a member redeems shares from a share account, Fineract checks that the redemption does not touch shares still inside their lock-in period. The check does not take earlier redemptions into account, so a member can redeem shares that are still locked in after one or more earlier redemptions.
