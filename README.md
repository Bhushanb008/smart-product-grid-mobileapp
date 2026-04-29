# Smart Product Grid Application

A highly optimized React Native application that manages products using the FakeStore API. This project demonstrates advanced state management, conflict resolution, and performance optimization techniques required for production-grade mobile apps.

## 🚀 Core Features

- **Product Grid:** Responsive layout displaying product titles, prices, categories, and real-time ratings.
- **Search & Filter:** Debounced search by title and horizontal scrollable category filters.
- **Advanced Sorting:** Multi-criteria sorting by Price (Low/High) and Rating.
- **Optimistic UI Updates:** Category changes reflect instantly with a simulated API delay and automatic rollback on failure.
- **Undo/Redo System:** A scalable patch-based history system to revert or re-apply manual changes.
- **Live Background Updates:** Simulated real-time price fluctuations handled with a robust conflict resolution mechanism.

## 🛠 Tech Stack & Decisions

- **Framework:** React Native (Functional Components + Hooks)
- **Networking:** Axios for API requests with simulated network failure logic.
- **Performance:** - `React.memo` & `useCallback` to prevent unnecessary re-renders in large lists.
  - Optimized `FlatList` with `windowSize` and `initialNumToRender` props.
- **State Architecture:** Local state with `useRef` for history tracking to avoid heavy re-renders during undo/redo operations.

## 🧠 Approach & Key Solutions

### 1. Conflict Resolution (Manual vs. Incoming Updates)
To handle the requirement of "Conflicts between manual changes and incoming updates," I implemented an `isUserInteracting` flag using `useRef`. 
- **Mechanism:** When a user opens the edit modal, the background price update interval is paused. It resumes only after the user closes the modal, ensuring manual edits are never overwritten by silent background mutations.

### 2. Race Condition Handling
Multiple rapid updates are managed using a `requestIdRef` counter.
- **Mechanism:** Each update request is assigned a unique ID. If an API response arrives but its ID doesn't match the latest `requestId`, it is ignored. This ensures the UI always stays consistent with the user's latest intent.

### 3. Performance Optimization
- **Immutable State:** Used shallow copying `[...products]` before sorting to prevent direct mutation of the React state.
- **Memoization:** The `ProductCard` is wrapped in `React.memo` with a custom comparison function. It only re-renders if the specific product's price, category, or loading state changes, keeping the `FlatList` buttery smooth even during live updates.

### 4. Edge Case Handling
- **Null Safety:** Strict checks for `selectedProduct` and `id` existence before any update operation to prevent app crashes.
- **API Failure Rollback:** If the simulated API call fails, the app performs an "Optimistic Rollback," reverting the specific item to its previous state and alerting the user.

## 📦 How to Run

1. Clone the repository `https://github.com/Bhushanb008/smart-product-grid-mobileapp`.
2. Run `npm install`
3. Run `npx react-native run-ios`.

## 📝 Deliverables Covered
- [x] Working Application
- [x] Code Repository (Clean & Modular)
- [x] README explaining decisions and edge cases