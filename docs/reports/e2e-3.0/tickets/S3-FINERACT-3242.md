FINERACT-3242 (Bug, security)
Title: Check bulk import permissions for groups and centers
Description: Group and center bulk imports (upload of the groups and centers import templates) do not check that the user has permission to create groups, centers and their meetings. Any authenticated user can create groups, centers and their collection meetings by import. The import must enforce the same permissions as creating them through the API.
