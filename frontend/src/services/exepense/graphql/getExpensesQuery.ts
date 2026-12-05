import { gql } from '@apollo/client'

export const GET_EXPENSES = gql`
  query FindExpenses($filters: ExpenseFilterInput!) {
    findExpenses(filters: $filters) {
      content {
        id
        amount
        date
        paymentMethod
        images {
          id
          url
        }
        apartment {
          id
          floor
          number
          bedrooms
          bathrooms
          squareMeters
          pricePerDay
          status
          images {
            id
            url
            isPrimary
          }
        }
        category
        description
        createdAt
      }
      totalItems
      totalPages
      currentPage
      rowsPerPage
    }
  }
`
