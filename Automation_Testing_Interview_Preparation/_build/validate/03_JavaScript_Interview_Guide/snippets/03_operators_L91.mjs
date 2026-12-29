// Only log in when the test is not already authenticated
isLoggedIn || (await loginPage.login(user));

// Only call the cleanup API when an id was created
createdOrderId && (await api.deleteOrder(createdOrderId));
