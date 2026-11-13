//
// 0008: troca o e-mail do registro EXISTENTE a1aj6e706u8bdib de
// professor@raciociniovivo.test para marcio.eliziario@hotmail.com.
// Preserva ID, nome, senha e qualquer relacionamento: nenhuma outra
// propriedade é alterada. Idempotente e sem efeito em cópias sem o registro.
//
migrate(
  (app) => {
    let user
    try {
      user = app.findRecordById('users', 'a1aj6e706u8bdib')
    } catch (_) {
      console.log('0008: registro do professor ausente nesta cópia — nada a fazer')
      return
    }

    if (user.getString('email') === 'marcio.eliziario@hotmail.com') {
      console.log('0008: e-mail já migrado — nada a fazer')
      return
    }

    user.setEmail('marcio.eliziario@hotmail.com')
    app.save(user)
    console.log('0008: e-mail do registro atualizado preservando o ID')
  },
  (app) => {
    let user
    try {
      user = app.findRecordById('users', 'a1aj6e706u8bdib')
    } catch (_) {
      return
    }
    if (user.getString('email') === 'marcio.eliziario@hotmail.com') {
      user.setEmail('professor@raciociniovivo.test')
      app.save(user)
    }
  },
)
